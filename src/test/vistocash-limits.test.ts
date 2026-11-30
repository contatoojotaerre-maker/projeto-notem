import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { LIMITS, SLOTS, limitRules, type RateRule } from '../lib/api-policy';
const org = '24d11bd3-9f9c-451c-8fb4-4e9a67aa9c05';
const fakeAuthorization = `Bearer ntm_homolog_${'0'.repeat(64)}`;
const sql = readFileSync('docs/interno/c3-vistocash-limits.sql', 'utf8');
const overrides = [...sql.matchAll(/\(target,'([^']+)',(\d+),(\d+)\)/g)].map(m => ({ bucket: m[1] ?? '', max: Number(m[2]), window: Number(m[3]) }));
const rules = (organization_id: string, env: 'sandbox' | 'production', path = '/api/v1/notas/exemplo/pdf') => limitRules({ organization_id, env, key_id: '20000000-0000-4000-8000-000000000001', method: 'GET', path, params: {} });
const effective = (organization_id: string, rr: RateRule[]) => rr.map(r => organization_id === org ? { ...r, ...overrides.find(o => o.bucket === r.bucket) } : r);
describe('C3: configuração exclusiva da VistoCash', () => {
 it.each([['pdf',60,60],['geral',600,60],['geral_organizacao',600,60],['geral_rajada',100,10]])('%s = %i por %i segundos', (bucket,max,window) => {
  expect(overrides.find(o => o.bucket === bucket)).toEqual({ bucket, max, window });
 });
 it('não inclui outros buckets nem muda valores globais ou concorrência', () => {
  expect(overrides.map(o => o.bucket).sort()).toEqual(['geral','geral_organizacao','geral_rajada','pdf']);
  expect(LIMITS.pdf.max).toBe(20); expect(LIMITS.geral.max).toBe(120); expect(LIMITS.geral_organizacao.max).toBe(240); expect(LIMITS.geral_rajada.max).toBe(30);
  expect(SLOTS.pdf).toBe(2);
  for (const env of ['sandbox','production'] as const) expect(rules(org,env).slot?.max).toBe(2);
 });
 it('vale nos dois ambientes, com contagem separada', () => {
  for (const env of ['sandbox','production'] as const) {
   const result=effective(org,rules(org,env).rules);
   expect(result.find(r=>r.bucket==='geral_organizacao')).toMatchObject({max:600,window:60,scope:`org:${org}:${env}`});
   expect(result.find(r=>r.bucket==='pdf')).toMatchObject({max:60,window:60,scope:expect.stringContaining(`:${env}`)});
  }
 });
 it('outra organização e limites específicos mantêm os padrões', () => {
  const other='30000000-0000-4000-8000-000000000001';
  expect(effective(other,rules(other,'sandbox').rules)).toEqual(rules(other,'sandbox').rules);
  const xml=effective(org,rules(org,'production','/api/v1/notas/exemplo/xml').rules);
  expect(xml.find(r=>r.bucket==='xml')).toMatchObject({max:60,window:60});
  expect(LIMITS.emissao_producao.max).toBe(20); expect(LIMITS.emissao_homologacao.max).toBe(10);
 });
});
const state=vi.hoisted(()=>({allowed:false,bucket:'pdf',retry:17,slot:'slot-1' as string|null}));
vi.mock('../integrations/supabase/client.server',()=>({supabaseAdmin:{
 from:()=>{
  const b:Record<string,unknown>={};
  for(const method of ['select','eq','update']) b[method]=()=>b;
  b['maybeSingle']=async()=>({data:{id:'20000000-0000-4000-8000-000000000001',organization_id:org,integration_id:'20000000-0000-4000-8000-000000000002',environment:'sandbox',revoked_at:null},error:null});
  b['single']=async()=>({data:{id:'20000000-0000-4000-8000-000000000002',name:'Fictícia',active:true,created_by:'20000000-0000-4000-8000-000000000003'},error:null});
  b['insert']=async()=>({data:null,error:null});
  return b;
 },
 rpc:async(name:string)=>({data:name==='api_rate_check'?{allowed:state.allowed,bucket:state.bucket,retry_after:state.retry}:name==='api_slot_acquire'?state.slot:null,error:null}),
}}));
describe('C3: recusas da API, sem chave real e sem geração real de PDF',()=>{
 it('limite excedido devolve 429, Retry-After e ID; não chama o PDF',async()=>{
  state.allowed=false;state.retry=17;
  const {apiRoute}=await import('../lib/api.server');const handler=vi.fn(async()=>({status:200,body:{ok:true}}));
  const response=await apiRoute({GET:handler}).GET({request:new Request('https://app.notemfiscal.com.br/api/v1/notas/exemplo/pdf',{headers:{Authorization:fakeAuthorization}}),params:{}});
  expect(response.status).toBe(429);expect(response.headers.get('Retry-After')).toBe('17');expect(response.headers.get('X-Request-Id')).toBeTruthy();
  expect(await response.json()).toMatchObject({erro:{codigo:'LIMITE_EXCEDIDO'}});expect(handler).not.toHaveBeenCalled();
 });
 it('terceiro PDF simultâneo recusa com 429 e espera de 5 segundos',async()=>{
  state.allowed=true;state.slot=null;
  const {apiRoute}=await import('../lib/api.server');const handler=vi.fn(async()=>({status:200,body:{ok:true}}));
  const response=await apiRoute({GET:handler}).GET({request:new Request('https://app.notemfiscal.com.br/api/v1/notas/exemplo/pdf',{headers:{Authorization:fakeAuthorization}}),params:{}});
  expect(response.status).toBe(429);expect(response.headers.get('Retry-After')).toBe('5');expect(handler).not.toHaveBeenCalled();
 });
});
