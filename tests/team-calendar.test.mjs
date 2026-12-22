import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarWindow} from '../src/lib/team/calendar.ts';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('Monday-first weeks cross the year and month boundaries correctly',()=>{
 let x=calendarWindow('semaine','2027-01-01','2026-12-22');
 assert.deepEqual([x.start,x.end,x.previous,x.next],['2026-12-28','2027-01-04','2026-12-21','2027-01-04']);
 x=calendarWindow('mois','2028-02-29','2026-12-22');assert.deepEqual([x.start,x.end,x.previous,x.next],['2028-02-01','2028-03-01','2028-01-01','2028-03-01']);
 x=calendarWindow('jour','2027-03-28','2026-12-22');assert.deepEqual([x.start,x.end],['2027-03-28','2027-03-29']);
 x=calendarWindow('xyz','invalid','2026-12-22');assert.deepEqual([x.mode,x.date],['semaine','2026-12-22']);
});
test('team routes and mutations use isolated server-side access checks',()=>{
 const proxy=read('src/proxy.ts');assert.match(proxy,/"\/equipe"/);assert.match(proxy,/"\/mon-planning"/);assert.match(proxy,/"\/rejoindre"/);
 const ownerActions=read('src/app/(app)/equipe/actions.ts');assert.equal((ownerActions.match(/await getWorkspaceForAction\(\)/g)||[]).length,5);
 const employeeAction=read('src/app/mon-planning/actions.ts');assert.match(employeeAction,/await getEmployeeAccess\(\)/);assert.match(employeeAction,/if\(!a.allowed\)/);assert.match(employeeAction,/rpc\("submit_team_report"/);
 const employeePage=read('src/app/mon-planning/page.tsx');assert.match(employeePage,/getEmployeeAccess\(\)/);assert.match(employeePage,/eq\("employee_id",a.user.id\)/);assert.doesNotMatch(employeePage,/\.from\("(?:clients|quotes|invoices|payments|chantiers|billing_subscriptions)"/);
 const sql=read('supabase/migrations/20261222160000_flash_equipe.sql');assert.match(sql,/CREATE POLICY team_assignments_read[\s\S]*employee_id=\(SELECT auth.uid\(\)\)/);assert.match(sql,/REVOKE ALL ON public.team_members,public.team_invitations,public.team_assignments,public.team_reports FROM PUBLIC,anon,authenticated/);assert.match(sql,/consumed_at IS NULL[\s\S]*INSERT INTO public.team_members/);
});
