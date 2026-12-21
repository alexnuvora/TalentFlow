import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../src/components/PartnerChatQuickReply.tsx',import.meta.url),'utf8');
test('unread messages offer quick reply without covering the active task',()=>{
 assert.match(s,/if\(\(previous===null\|\|unreadCount>previous\)&&!suppressedUntilNewMessage\.current\)\{setOpen\(true\)\}/);
 assert.match(s,/aria-expanded=\{expanded\}/);
 assert.match(s,/expanded&&<div className="partner-chat-quick-shell/);
 assert.match(s,/inert=\{!open\}/);
});
test('panel closes at zero unread and stays suppressed after a reply until a new message',()=>{
 assert.match(s,/if\(unreadCount===0\)\{suppressedUntilNewMessage\.current=false;setOpen\(false\);return\}/);
 assert.match(s,/suppressedUntilNewMessage\.current=true;setReply\(''\);setOpen\(false\)/);
 assert.match(s,/if\(previous!==null&&unreadCount>previous\)\{suppressedUntilNewMessage\.current=false;setOpen\(true\)\}/);
});
