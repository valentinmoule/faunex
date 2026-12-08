import { describe, it, expect } from 'vitest';
import { readInviteToken } from '@/pages/FamilyInvitePage';
const tok='a'.repeat(64);
describe('readInviteToken',()=>{
  it('reads the query parameter that survives email redirects',()=>expect(readInviteToken(`?token=${tok}`,'',null)).toBe(tok));
  it('still accepts older links with a fragment',()=>expect(readInviteToken('',`#${tok}`,null)).toBe(tok));
  it('rejects malformed tokens',()=>expect(readInviteToken('?token=abc','',null)).toBe(''));
});
