/**
 * SQL: `candidate` (a leads table or alias) shares one of the phones of lead `?` (one bound lead id). Do-not-call follows
 * the person, so a shared number on many leads (see 0004_shared_phones.sql) does not count.
 */
export const sharesPhoneWith = (candidate: string) => `EXISTS (SELECT 1 FROM json_each(${candidate}.phones) a, json_each((SELECT phones FROM leads WHERE id = ?)) b
                WHERE replace(a.value, '-', '') = replace(b.value, '-', '')
                  AND replace(replace(b.value, '-', ''), ' ', '') NOT IN (SELECT digits FROM shared_phones))`;
