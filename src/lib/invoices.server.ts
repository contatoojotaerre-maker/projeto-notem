import type { Json } from '@/integrations/supabase/types';
import { MUNICIPAL_RATE_REJECTIONS, learningFromCodes } from './municipal-iss-rate';
import type { DB } from './api.server';
import { callTransmissor,TransmissorError } from './transmissor.server';
import { readAuthorizedNfse } from './nfse-xml';
import { explainKeySchemaDefect,governmentErrors,invoiceOut,verificationDecision,type Invoice,type Transmission,type GovernmentReply } from './invoices';
import { explicitExternalDps } from './external-dps';
import { dpsWithNumber,putXml,putXmlOptional,xmlOf,type XmlRef } from './xml-files.server';
import { ALPHANUMERIC_CNPJ_CONVERSION_ERROR,IBSCBS_OLD_LAYOUT_ERROR,LAYOUT_NOT_CONVERTIBLE,convertDpsLayout,detectDpsLayout,dpsXmlVersion,type LayoutVersion } from './dps-layout';
import { currentDpsLayout } from './platform-settings.server';
import { isAccessKey } from './fiscal-ids';

async function payload(db:DB,i:Invoice){return transmissorPayload(db,i,'assinatura/transmissão ou consulta da nota '+i.id);}
/** Version (1.01/1.02) a note was issued in: the versao of its stored DPS base (replaced before each send, so it is the
 * version actually sent). Consultations and events of the note always use that version's endpoint, whatever the current
 * date setting, so switching back and forth never loses access to notes already issued. */
export async function invoiceLayoutVersion(db:DB,i:Pick<Invoice,'id'>):Promise<LayoutVersion>{
 // A read failure throws (the caller retries later) instead of guessing an endpoint; no base = older note, 1.01.
 const base=await xmlOf(db,'invoices',i.id,'unsigned_dps');
 return base?dpsXmlVersion(base):'1.01';
}
/** Common transmissor fields. versao_leiaute tells the transmissor which government endpoint to use (1.02 = Sefin /v2 in
 * production; restricted production has a single endpoint). Without an explicit value it is the note's own version. */
export async function transmissorPayload(db:DB,i:Pick<Invoice,'id'|'company_id'|'organization_id'|'created_by'|'environment'>,purpose:string,actor=i.created_by,version?:LayoutVersion){
 const versao_leiaute:LayoutVersion=version??(i.id?await invoiceLayoutVersion(db,i):'1.01');
 const r=await db.from('company_certificate_material').select('key_version,nonce,data').eq('company_id',i.company_id).eq('organization_id',i.organization_id).maybeSingle();
 if(r.error||!r.data)throw new TransmissorError('ENVELOPE_INVALIDO',422);
 const audit=await db.from('certificate_audit_events').insert({company_id:i.company_id,organization_id:i.organization_id,user_id:actor,action:'used',purpose,environment:i.environment,result:'solicitado'});
 if(audit.error)throw new TransmissorError('AUDITORIA_INDISPONIVEL',422);
 return {organizacao_id:i.organization_id,empresa_id:i.company_id,ambiente:i.environment==='sandbox'?'homologacao':'producao',versao_leiaute,envelope:{versao_chave:r.data.key_version,nonce:r.data.nonce,dados:r.data.data}};
}
// XML never goes in the patch: only file references (files.*), persisted atomically by finish_invoice_attempt.
type Patch=Partial<Invoice>&{message?:string;files?:{signed_dps?:XmlRef|undefined;authorized_nfse?:XmlRef}};
export async function persistInvoiceResult(db:DB,i:Invoice,patch:Patch,event:string,request?:Request){
 if(!i.claim_token)throw new Error('INVOICE_LEASE_MISSING');
 const next={...i,...patch,updated_at:new Date().toISOString()};
 let substituted:Json|undefined;
 if(next.status==='authorized'&&i.substitutes_invoice_id){const o=await db.from('invoices').select('*').eq('id',i.substitutes_invoice_id).eq('organization_id',i.organization_id).maybeSingle();if(o.error)throw new Error('INVOICE_READ_FAILED');if(o.data)substituted=invoiceOut({...o.data,status:'substituted',substituted_by_invoice_id:i.id,pending_operation:null,updated_at:next.updated_at}) as Json;}
 const r=await db.rpc('finish_invoice_attempt',{_id:i.id,_token:i.claim_token,_patch:patch as Json,_nota:invoiceOut(next) as Json,_event:event,...substituted?{_substituted_nota:substituted}:{}});
 if(r.error)throw new Error('INVOICE_FINISH_FAILED');
 if(!r.data){const current=await db.from('invoices').select('*').eq('id',i.id).eq('organization_id',i.organization_id).single();if(current.error)throw new Error('INVOICE_READ_FAILED');return current.data;}
 if(request&&['authorized','rejected'].includes(r.data.status)){
  const wait=(request as Request&{waitUntil?:(p:Promise<unknown>)=>void}).waitUntil;
  const master=process.env['WEBHOOK_ENCRYPTION_KEY'];
  if(master&&typeof wait==='function'){const {processWebhookBatch}=await import('./webhooks.server');try{wait.call(request,processWebhookBatch(db,master,{skipDisable:true}).catch(()=>console.error('INVOICE_WEBHOOK_FAILED')));}catch{ /* durable queue remains */ }}
 }
 return r.data;
}
// Owner rule: E0640/E0635 teach the municipality+environment answer used by the next emissions (auditable, clearable).
export async function recordRateLearning(db:DB,i:Pick<Invoice,'id'|'environment'|'provider_snapshot'>,codes:readonly string[]){
 const l=learningFromCodes(codes);const m=(i.provider_snapshot as {municipality_ibge_code?:string}|null)?.municipality_ibge_code;if(!l||!m)return;
 const r=await db.from('municipal_iss_rate_learnings').insert({municipality_ibge_code:m,environment:i.environment,requires_rate:l.requires_rate,government_code:l.government_code,invoice_id:i.id});
 if(r.error)console.error(JSON.stringify({event:'municipal_iss_rate_learning_failed',invoice_id:i.id}));
}
export async function applyGovernmentReply(db:DB,i:Invoice,res:Transmission,request?:Request){
 const reply=res.resposta??{};const signedRef=await putXmlOptional(db,i.environment,'invoices',i.id,'signed_dps',res.dps_assinada);const signed=signedRef?{files:{signed_dps:signedRef}}:{};
 const xml=reply.corpo_json?.['nfseXml'];
 if(reply.status===201&&typeof xml==='string'){
  try{const p=i.provider_snapshot as {cnpj?:string};const n=readAuthorizedNfse(xml,{dpsId:i.dps_id,environment:i.environment,cnpj:p?.cnpj??''});const key=reply.corpo_json?.['chaveAcesso'];if(key&&key!==n.accessKey)throw new Error('KEY_MISMATCH');const authorized=await putXml(db,i.environment,'invoices',i.id,'authorized_nfse',xml);return await persistInvoiceResult(db,i,{files:{...signed.files,authorized_nfse:authorized},status:'authorized',dispatch_state:'completed',access_key:n.accessKey,nfse_number:n.number,authorized_at:n.authorizedAt,government_values:{base:n.base,rate:n.rate,iss:n.iss,net:n.net,withheld:n.withheld,ibs_cbs:n.ibsCbs as Json},message:'Nota autorizada pelo governo.'},'authorized',request);}catch(e){console.error('INVOICE_XML_RECONCILIATION_REQUIRED',i.id);}
 }
 if(reply.status===400||reply.status===403){
  let errors=governmentErrors(reply,i.id);
  // Owner rule: a municipal-rate refusal means the aderenteAmbienteNacional criterion may need adjusting; log it (no tax data).
  {const codes=errors.map(x=>x.codigo_governo).filter(c=>(MUNICIPAL_RATE_REJECTIONS as readonly string[]).includes(String(c)));if(codes.length){console.warn(JSON.stringify({event:'municipal_iss_rate_rejection',invoice_id:i.id,environment:i.environment,codes}));await recordRateLearning(db,i,codes);}}
  // Owner rule 07/12/2026: an old-layout production DPS refused with E1235 may mean the government switched layouts.
  {const {rejectionLayoutSignal,recordLayoutSignals}=await import('./layout-signals.server');const sig=rejectionLayoutSignal(i.environment,i.id,res.dps_assinada,errors.map(x=>x.codigo_governo));if(sig)await recordLayoutSignals(db,i.environment,[sig]);}
  // Substitution of a note whose key carries letters: explain the known defect of the official TSChaveNFSe.
  let substitutedKey:string|null=/<chSubstda>([0-9A-Z]{50})<\/chSubstda>/.exec(res.dps_assinada??'')?.[1]??null;
  if(!substitutedKey&&i.substitutes_invoice_id){const o=await db.from('invoices').select('access_key').eq('id',i.substitutes_invoice_id).eq('organization_id',i.organization_id).maybeSingle();substitutedKey=o.data?.access_key??null;}
  errors=explainKeySchemaDefect(errors,substitutedKey,'substituicao');
  if(!errors.length)errors=[{campo:reply.status===403?'certificado':'nota',mensagem:reply.status===403?'O governo recusou o certificado da empresa. Confira sua validade e autorização para emitir.':'O governo rejeitou a nota. Confira os dados enviados e os detalhes originais.',codigo_governo:String(reply.status),mensagem_governo:'Rejeição informada pelo governo.',complemento:null,nota_id:i.id}];
  try{const {rejectionProcessedAt,sanitizedRejection}=await import('./rejection-record');const body=(reply.corpo_json??null) as Record<string,unknown>|null;const rec=await db.from('invoice_dps_attempts').upsert({invoice_id:i.id,organization_id:i.organization_id,series:i.dps_series as number,number:i.dps_number as unknown as number,dps_id:i.dps_id as string,government_response:sanitizedRejection(reply.status??0,body) as NonNullable<Json>,government_processed_at:rejectionProcessedAt(body),disposition:'rejected'},{onConflict:'invoice_id,dps_id',ignoreDuplicates:true});if(rec?.error)throw rec.error;}catch{console.error(JSON.stringify({event:'rejection_record_failed',invoice_id:i.id}));}
  const result=await persistInvoiceResult(db,i,{...signed,status:'rejected',dispatch_state:'completed',government_errors:errors as NonNullable<Json>,message:errors[0]?.mensagem??'Nota rejeitada.'},'rejected',request);
  if(reply.status===403){const {refreshReadiness}=await import('./readiness.server');await refreshReadiness(db,i.company_id);}
  return result;
 }
 return persistInvoiceResult(db,i,{...signed,status:'verifying',dispatch_state:'uncertain',message:'Aguardando confirmação do governo; não envie com outra chave.'},'verifying',request);
}
/** A timeout/network failure is ambiguous: never assume the fiscal request was not sent. */
export function definitelyNotSent(e:unknown){return e instanceof TransmissorError&&(e.code==='CREDENCIAL'||(e.status!==undefined&&[400,422].includes(e.status)&&['DPS_INVALIDA','EVENTO_INVALIDO','ENVELOPE_INVALIDO','REQUISICAO_INVALIDA','AUDITORIA_INDISPONIVEL'].includes(e.code)));}
/**
 * DPS about to be sent, in the layout in force right now. Runs only under the dispatch lease of a path that already
 * allows sending (first send, certain non-send, E0014 advance). When the stored base is in another layout it is rebuilt
 * with the same number and values, stored, and its reference replaced atomically before anything is sent.
 */
export async function dpsForSending(db:DB,i:Invoice,now=Date.now()):Promise<string>{
 const base=await xmlOf(db,'invoices',i.id,'unsigned_dps');if(!base)throw new Error('DPS_BASE_AUSENTE');
 const target=await currentDpsLayout(db,i.environment as 'sandbox'|'production',now);const source=detectDpsLayout(base);
 if(source===target)return dpsWithNumber(base,i.dps_id,i.dps_number);
 if(!i.claim_token)throw new Error('DPS_LEASE_AUSENTE');
 const rebuilt=convertDpsLayout(base,target);
 const file=await putXml(db,i.environment as 'sandbox'|'production','invoices',i.id,'unsigned_dps',rebuilt);
 const r=await db.rpc('replace_invoice_dps_base',{_id:i.id,_org:i.organization_id,_token:i.claim_token,_file:file as Json,_from:source,_to:target});
 if(r.error||r.data!==true)throw new Error('DPS_LAYOUT_REPLACE_FAILED');
 return dpsWithNumber(rebuilt,i.dps_id,i.dps_number);
}
export async function sendInvoice(db:DB,i:Invoice,request?:Request,deadline=Date.now()+20000):Promise<Invoice>{
 const claim=await db.rpc('claim_invoice_dispatch',{_id:i.id,_org:i.organization_id});if(claim.error)throw new Error('INVOICE_CLAIM_FAILED');const claimed=claim.data?.[0];if(!claimed){const r=await db.from('invoices').select('*').eq('id',i.id).eq('organization_id',i.organization_id).single();if(r.error)throw new Error('INVOICE_READ_FAILED');return r.data;}
 // The DPS is read (and its hash checked) before sending: an unreadable file is a certain "not sent", never an ambiguity.
 let dpsXml:string;try{dpsXml=await dpsForSending(db,claimed);}catch(e){const code=e instanceof Error?e.message:'';const alnum=code===ALPHANUMERIC_CNPJ_CONVERSION_ERROR,ibs=code===IBSCBS_OLD_LAYOUT_ERROR,fixed=code===LAYOUT_NOT_CONVERTIBLE;console.error(alnum?'INVOICE_DPS_ALPHANUMERIC_OLD_LAYOUT':ibs?'INVOICE_DPS_IBSCBS_OLD_LAYOUT':fixed?'INVOICE_DPS_LAYOUT_NOT_CONVERTIBLE':'INVOICE_DPS_FILE_UNAVAILABLE',claimed.id);return persistInvoiceResult(db,claimed,{status:'processing',dispatch_state:'not_sent',message:alnum?'Envio não realizado: CNPJ alfanumérico exige o leiaute da NT 009, que ainda não está em vigor em produção. Tente novamente após a vigência com a mesma Idempotency-Key.':ibs?'Envio não realizado: a nota leva IBS/CBS, que não existe no leiaute em vigor neste ambiente. Tente novamente após a vigência da NT 009 com a mesma Idempotency-Key.':fixed?'Envio não realizado: o leiaute da NFS-e mudou e esta DPS não pode ser convertida para o novo leiaute. Emita uma nova nota.':'Envio não realizado. Tente novamente com a mesma Idempotency-Key.'},'not_sent',request);}
 // Official-schema check of exactly what is sent (number applied): invalid = certain "not sent", nothing reaches the
 // government; validator unavailable = sent as before and counted for System health (the government still validates).
 {const layout=detectDpsLayout(dpsXml);const {validateDpsXsd,recordXsdBypass,DPS_XSD_INVALID_MESSAGE}=await import('./dps-xsd.server');const x=await validateDpsXsd(dpsXml,layout);
  if(x.status==='invalid'){console.error('DPS_XSD_INVALIDA',claimed.id,layout,x.detail);return persistInvoiceResult(db,claimed,{status:'processing',dispatch_state:'not_sent',message:`Envio não realizado: ${DPS_XSD_INVALID_MESSAGE}`},'not_sent',request);}
  if(x.status==='unavailable')await recordXsdBypass(db,claimed.environment as 'sandbox'|'production',claimed.id,layout,x.reason);}
 let res:Transmission;
 try{const base=await transmissorPayload(db,claimed,'assinatura/transmissão ou consulta da nota '+claimed.id,claimed.created_by,dpsXmlVersion(dpsXml));res=await callTransmissor<Transmission>('/v1/nfse/emitir',{...base,dps_xml:dpsXml,tempo_limite_segundos:Math.max(1,Math.min(18,Math.floor((deadline-Date.now())/1000)))});}
 catch(e){return persistInvoiceResult(db,claimed,{status:definitelyNotSent(e)?'processing':'verifying',dispatch_state:definitelyNotSent(e)?'not_sent':'uncertain',message:definitelyNotSent(e)?'Envio não realizado. Tente novamente com a mesma Idempotency-Key.':'Aguardando confirmação do governo.'},definitelyNotSent(e)?'not_sent':'verifying',request);}
 if(explicitExternalDps(res.resposta??{})&&claimed.claim_token){
  // Each externally used number keeps its own XML (unsigned mandatory, signed when returned) to prevent reuse.
  let files:{unsigned:XmlRef;signed?:XmlRef|undefined};
  try{files={unsigned:await putXml(db,claimed.environment,'invoice_dps_attempts',claimed.id,`unsigned-${claimed.dps_number}`,dpsXml),signed:await putXmlOptional(db,claimed.environment,'invoice_dps_attempts',claimed.id,`signed-${claimed.dps_number}`,res.dps_assinada)};}catch{throw new Error('EXTERNAL_DPS_RETRY_FAILED');}
  const retry=await db.rpc('retry_external_dps',{_id:claimed.id,_org:claimed.organization_id,_token:claimed.claim_token,_response:res.resposta as Json,_files:files as Json});
  if(retry.error)throw new Error('EXTERNAL_DPS_RETRY_FAILED');
  if(retry.data&&retry.data.dps_id!==claimed.dps_id){if(deadline-Date.now()>3000)return sendInvoice(db,retry.data,request,deadline);return retry.data;}
  if(!retry.data){const current=await db.from('invoices').select('*').eq('id',claimed.id).eq('organization_id',claimed.organization_id).single();if(current.error)throw new Error('INVOICE_READ_FAILED');return current.data;}
 }
 return applyGovernmentReply(db,claimed,res,request);
}
export async function processExternalDps(db:DB){const rows=await db.rpc('pending_external_dps',{_limit:5});if(rows.error)throw new Error('EXTERNAL_DPS_QUEUE_FAILED');let completed=0,failed=0;for(const i of rows.data??[]){try{const n=await sendInvoice(db,i);if(['authorized','rejected'].includes(n.status))completed++;}catch{failed++;}}return {reserved:rows.data?.length??0,completed,failed};}
export async function processInvoiceVerifications(db:DB,now=Date.now()){
 const claims=await db.rpc('claim_invoice_verifications',{_limit:5});if(claims.error)throw new Error('INVOICE_VERIFICATION_CLAIM_FAILED');let completed=0,failed=0;
 for(const i of claims.data??[]){
  try{
   const base=await payload(db,i);const d=await callTransmissor<Transmission>('/v1/dps/consultar',{...base,id_dps:i.dps_id});const reply=d.resposta??{};const decision=verificationDecision(reply,i.verification_started_at??i.last_attempt_at??i.emitted_at,now);
   if(decision==='missing'){await persistInvoiceResult(db,i,{status:'rejected',dispatch_state:'completed',government_errors:[{campo:'nota',mensagem:'O governo não gerou esta nota',codigo_governo:'404',mensagem_governo:'DPS não encontrada',nota_id:i.id}],message:'O governo não gerou esta nota'},'rejected');completed++;continue;}
   const key=reply.corpo_json?.['chaveAcesso'];
   if(decision==='found'&&isAccessKey(key)){
    const n=await callTransmissor<Transmission>('/v1/nfse/consultar',{...base,chave_acesso:key});const xml=n.resposta?.corpo_json?.['nfseXml'];
    if(n.resposta?.status===200&&typeof xml==='string'){const next=await applyGovernmentReply(db,i,{resposta:{...n.resposta,status:201,corpo_json:{...n.resposta.corpo_json,chaveAcesso:key}}});if(next.status==='authorized')completed++;else failed++;continue;}
   }
   await persistInvoiceResult(db,i,{status:'verifying',dispatch_state:'uncertain',message:'Consulta ainda sem confirmação; nova tentativa no próximo ciclo.'},'verifying');
  }catch{failed++;await persistInvoiceResult(db,i,{status:'verifying',dispatch_state:'uncertain',message:'Não foi possível consultar o governo; nova tentativa no próximo ciclo.'},'verifying');}
 }
 return {reserved:claims.data?.length??0,completed,failed};
}