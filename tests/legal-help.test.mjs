import test from "node:test";
import assert from "node:assert/strict";
import {legalAcknowledged,legalApproved,legalSignupAllowed,LEGAL_VERSION} from "../src/lib/legal.ts";
import {faq,findFaq} from "../src/lib/help-faq.ts";
import {helpAiEnabled} from "../src/lib/help-ai.ts";
test("separate unchecked legal confirmations, approval fails closed in production",()=>{
 const f=new FormData();assert.equal(legalAcknowledged(f),false);f.set("legal_terms","yes");assert.equal(legalAcknowledged(f),false);f.set("legal_privacy","yes");assert.equal(legalAcknowledged(f),true);
 const previous=process.env.VERCEL_ENV;process.env.VERCEL_ENV="production";try{assert.equal(legalApproved(),false);assert.equal(legalSignupAllowed(),false);}finally{if(previous===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=previous;}
 assert.equal(LEGAL_VERSION,"2026-12-26.1");
});
test("local answers exist without a paid service",()=>{
 assert.equal(faq.length,14);
 assert.equal(findFaq("Comment joindre des photos ?").id,"photo");
 assert.equal(findFaq("Comment résilier ?").id,"resiliation");
 assert.equal(findFaq("Comment inviter un salarié ?").id,"equipe");
 assert.equal(findFaq("astronomie cosmologie"),null);
 assert.equal(helpAiEnabled(),false);
});
