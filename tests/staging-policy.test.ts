import {describe, expect, it} from 'vitest';
import type {ModeratorAccount} from '../apps/server/src/moderation';
import {deploymentOrigin, validateProduction} from '../apps/server/src/staging-policy';

const admins: ModeratorAccount[] = [{id:'fixture',name:'Test',role:'admin',credential:'fixture-not-for-use'}];
const production = {
  NODE_ENV:'production', PUBLIC_ORIGIN:'https://staging.example.test',
  DATABASE_URL:'postgresql://localhost/fixture',
};

describe('production startup policy', () => {
  it('permits public guests in production and ignores obsolete invite settings during the transition', () => {
    expect(() => validateProduction(production, admins)).not.toThrow();
    expect(() => validateProduction({...production,BETA_INVITE:'legacy'}, admins)).not.toThrow();
    expect(() => validateProduction({NODE_ENV:'development'}, [])).not.toThrow();
  });

  it('uses the assigned Render HTTPS origin and requires a database CA', () => {
    const render = {...production, PUBLIC_ORIGIN:undefined, RENDER:'true', RENDER_EXTERNAL_URL:'https://staging.onrender.com'};
    expect(deploymentOrigin(render)).toBe(render.RENDER_EXTERNAL_URL);
    expect(() => validateProduction(render, admins)).toThrow('DATABASE_CA_CERT');
    expect(() => validateProduction({...render, DATABASE_CA_CERT:'fixture-ca'}, admins)).not.toThrow();
    expect(() => validateProduction({...render, DATABASE_CA_CERT_BASE64:'fixture-ca'}, admins)).not.toThrow();
    expect(() => validateProduction({...render, RENDER_EXTERNAL_URL:undefined, DATABASE_CA_CERT:'fixture-ca'}, admins))
      .toThrow('PUBLIC_ORIGIN');
  });

  it.each([
    ['PUBLIC_ORIGIN','https://staging.example.test/join'],
    ['PUBLIC_ORIGIN','http://staging.example.test'],
    ['DATABASE_URL',undefined],
  ])('fails when %s has unsupported configuration', (name,value) => {
    expect(() => validateProduction({...production,[name]:value}, admins)).toThrow(name);
  });

  it('requires a named admin and operator confirmation before enabling Google', () => {
    expect(() => validateProduction(production, [])).toThrow('moderator admin');
    expect(() => validateProduction({...production, SUPABASE_URL:'https://provider.example.test', SUPABASE_GOOGLE:'true'}, admins))
      .toThrow('GOOGLE_OAUTH_VERIFIED');
    expect(() => validateProduction({...production, BETA_RISK_VERIFY:'true'}, admins)).toThrow('verified Google');
  });
});
