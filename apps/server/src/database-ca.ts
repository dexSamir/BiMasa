import {X509Certificate} from 'node:crypto';

export function databaseCaFromEnv(env: NodeJS.ProcessEnv): string | undefined {
  const pem = env.DATABASE_CA_CERT;
  const encoded = env.DATABASE_CA_CERT_BASE64;
  if (pem !== undefined && encoded !== undefined) {
    throw new Error('Set only one of DATABASE_CA_CERT and DATABASE_CA_CERT_BASE64.');
  }
  if (encoded === undefined) return pem;
  const base64 = encoded.trim();
  const decoded = Buffer.from(base64, 'base64');
  if (!base64 || decoded.toString('base64') !== base64) {
    throw new Error('DATABASE_CA_CERT_BASE64 must contain the standard Base64 encoding of the entire downloaded CA PEM.');
  }
  return decoded.toString('utf8');
}

export function verifiedDatabaseCa(input: string): string[] {
  const pem = input.replace(/\\r\\n|\\n|\r\n/g, '\n').trim();
  const certificatePattern = /-----BEGIN CERTIFICATE-----\s+[A-Za-z0-9+/=\s]+?-----END CERTIFICATE-----/g;
  const blocks = pem.match(certificatePattern);
  if (!blocks || pem.replace(certificatePattern, '').trim()) {
    throw new Error('Database CA is invalid. Set DATABASE_CA_CERT to the complete downloaded CA PEM, or use DATABASE_CA_CERT_BASE64.');
  }
  const certificates = blocks.map(block => {
    try {
      return new X509Certificate(block);
    } catch {
      throw new Error('Database CA contains an unreadable certificate. Copy the complete PEM or encode the original CA file again.');
    }
  });
  if (certificates.some(certificate => !certificate.ca)) {
    throw new Error('Database CA must contain CA certificates. Use the downloaded Supabase CA rather than the pooler leaf certificate.');
  }
  return certificates.map(certificate => certificate.toString());
}
