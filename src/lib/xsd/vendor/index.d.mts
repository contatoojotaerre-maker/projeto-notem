// Minimal typings for the parts of libxml2-wasm used by dps-xsd.server.ts.
export declare class XmlDocument { static fromString(xml: string, options?: { url?: string }): XmlDocument; dispose(): void; }
export declare class XsdValidator { static fromDoc(doc: XmlDocument): XsdValidator; validate(doc: XmlDocument): void; dispose(): void; }
export declare class XmlValidateError extends Error { details: { message: string; line?: number }[]; }
export declare function xmlRegisterInputProvider(provider: { match(url: string): boolean; open(url: string): number | undefined; read(fd: number, buf: Uint8Array): number; close(fd: number): boolean }): boolean;
