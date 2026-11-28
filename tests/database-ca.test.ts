import {rootCertificates} from 'node:tls';
import {describe, expect, it} from 'vitest';
import {databaseCaFromEnv, verifiedDatabaseCa} from '../apps/server/src/database-ca';
import {openPostgres} from '../apps/server/src/postgres';

const pem = rootCertificates[0]!;
const url = 'postgresql://fixture:private-test-value@localhost:1/postgres?sslmode=verify-full';

describe('database CA configuration', () => {
  it('normalizes normal PEM, CRLF and literal newlines to the same trust anchor', () => {
    const expected = verifiedDatabaseCa(pem);
    for (const separator of ['\r\n', '\\n', '\\r\\n']) {
      expect(verifiedDatabaseCa(pem.replaceAll('\n', separator))).toEqual(expected);
    }
    expect(verifiedDatabaseCa(`${pem}\n${rootCertificates[1]!}`)).toHaveLength(2);
  });

  it('decodes the full PEM from one Base64 environment variable', () => {
    const encoded = Buffer.from(pem).toString('base64');
    expect(verifiedDatabaseCa(databaseCaFromEnv({DATABASE_CA_CERT_BASE64:encoded})!)).toEqual(verifiedDatabaseCa(pem));
    expect(() => databaseCaFromEnv({DATABASE_CA_CERT_BASE64:'???'})).toThrow('standard Base64');
    expect(() => databaseCaFromEnv({DATABASE_CA_CERT:pem,DATABASE_CA_CERT_BASE64:encoded})).toThrow('Set only one');
  });

  it('fails before a network attempt when the configured certificate is incomplete', async () => {
    await expect(openPostgres(url, pem.split('\n').slice(1).join('\n'))).rejects.toThrow('Database CA is invalid');
    await expect(openPostgres(url, '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----')).rejects.toThrow('unreadable certificate');
    await expect(openPostgres(url, Buffer.from(pem).toString('base64'))).rejects.toThrow('DATABASE_CA_CERT_BASE64');
  });
});
