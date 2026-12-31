// Shop isolation and role tests, run against the real database.
// Everything happens in one transaction that always ends in an exception, so no
// account or row is ever left behind. Queries run as the same `authenticated`
// and `anon` roles the API uses.
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { sql } from "../scripts/sb.mjs";

const users = {
  ownerA: "00000000-0000-4000-8000-00000000000a",
  ownerB: "00000000-0000-4000-8000-00000000000b",
  techA: "00000000-0000-4000-8000-00000000000c",
  outsider: "00000000-0000-4000-8000-00000000000d",
  writer: "00000000-0000-4000-8000-00000000000e",
};
const email = (who: string) => `rls-${who.toLowerCase()}@example.invalid`;
type Actor = keyof typeof users | "anon" | "admin";

/** `rows` is how many rows the statement must return or change; `error` is what it must fail with. */
type Case = { name: string; as: Actor; run: string; rows?: number; error?: string; save?: string };
const cases: Case[] = [];
const add = (name: string, as: Actor, run: string, expected: Omit<Case, "name" | "as" | "run">) => cases.push({ name, as, run, ...expected });

const denied = "permission denied|row-level security";
const shopA = "(select shop_id from public.memberships where user_id = '" + users.ownerA + "')";
const nil = "00000000-0000-0000-0000-000000000000";

// Setup, through the same functions the app calls. `:A` and `:B` are the shop ids.
add("owner A creates a shop", "ownerA", "select public.create_shop('Test Shop A', 'Owner A')", { rows: 1, save: "A" });
add("owner B creates a shop", "ownerB", "select public.create_shop('Test Shop B', 'Owner B')", { rows: 1, save: "B" });
add("owner A invites a technician", "ownerA", `select public.create_invite('${email("techA")}', 'technician')`, { rows: 1, save: "techToken" });
add("technician accepts", "techA", "select public.accept_invite(':techToken', 'Tech A')", { rows: 1 });
add("owner B has a pending invite", "ownerB", "select public.create_invite('pending@example.invalid', 'technician')", { rows: 1 });

// Reading
for (const table of ["shops", "memberships", "invites"]) {
  add(`A cannot read B's ${table}`, "ownerA", `select shop_id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select shop_id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select shop_id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select shop_id from public.${table}`, { error: denied });
}
add("A sees its own shop", "ownerA", "select id from public.shops", { rows: 1 });
add("A sees its own two members", "ownerA", "select user_id from public.memberships", { rows: 2 });

// Writing across shops
add("A cannot insert a shop directly", "ownerA", "insert into public.shops (name) values ('Sneaky')", { error: denied });
add("A cannot update B's shop", "ownerA", "update public.shops set name = 'Taken' where id = ':B'", { rows: 0 });
add("A cannot delete B's shop", "ownerA", "delete from public.shops where id = ':B'", { error: denied });
add("A cannot join B", "ownerA", `insert into public.memberships (shop_id, user_id, role, name, email) values (':B', '${users.outsider}', 'owner', 'x', 'x@x.co')`, { error: denied });
add("A cannot change B's staff", "ownerA", "update public.memberships set role = 'technician' where shop_id = ':B'", { rows: 0 });
add("A cannot remove B's staff", "ownerA", "delete from public.memberships where shop_id = ':B'", { rows: 0 });
add("A cannot move staff into B", "ownerA", `update public.memberships set shop_id = ':B' where user_id = '${users.techA}'`, { error: denied });
add("A cannot insert into B's invites", "ownerA", `insert into public.invites (shop_id, email, role, token_hash, created_by) values (':B', 'x@x.co', 'owner', '\\x00', '${users.ownerB}')`, { error: denied });
add("A cannot update B's invites", "ownerA", "update public.invites set role = 'owner' where shop_id = ':B'", { error: denied });
add("A cannot delete B's invites", "ownerA", "delete from public.invites where shop_id = ':B'", { rows: 0 });
add("B is unchanged", "admin", "select 1 from public.shops where id = ':B' and name = 'Test Shop B'", { rows: 1 });
add("B still has one owner", "admin", "select 1 from public.memberships where shop_id = ':B' and role = 'owner'", { rows: 1 });
add("B's invite survived", "admin", "select 1 from public.invites where shop_id = ':B' and role = 'technician'", { rows: 1 });

// Roles
add("technician cannot rename the shop", "techA", `update public.shops set name = 'Mine' where id = ${shopA}`, { rows: 0 });
add("technician cannot promote themselves", "techA", `update public.memberships set role = 'owner' where user_id = '${users.techA}'`, { rows: 0 });
add("technician cannot remove the owner", "techA", `delete from public.memberships where user_id = '${users.ownerA}'`, { rows: 0 });
add("technician cannot see invites", "techA", "select id from public.invites", { rows: 0 });
add("technician cannot invite", "techA", "select public.create_invite('y@example.invalid', 'owner')", { error: "Only an owner" });
add("technician cannot open a second shop", "techA", "select public.create_shop('Second', 'Tech')", { error: "already belongs" });
add("last owner cannot be demoted", "ownerA", `update public.memberships set role = 'technician' where user_id = '${users.ownerA}'`, { error: "at least one owner" });
add("last owner cannot be removed", "ownerA", `delete from public.memberships where user_id = '${users.ownerA}'`, { error: "at least one owner" });
add("token hashes are not readable", "ownerB", "select token_hash from public.invites", { error: denied });

// Invites
add("owner A invites a writer", "ownerA", `select public.create_invite('${email("writer")}', 'service_writer')`, { rows: 1, save: "writerToken" });
add("another email cannot use the invite", "outsider", "select public.accept_invite(':writerToken', 'Thief')", { error: "not valid" });
add("a wrong token fails", "writer", `select public.accept_invite('${nil}', 'Writer')`, { error: "not valid" });
add("the invited person can accept", "writer", "select public.accept_invite(':writerToken', 'Writer')", { rows: 1 });
add("an invite works only once", "writer", "select public.accept_invite(':writerToken', 'Again')", { error: "not valid" });
add("a used invite has no preview", "anon", "select * from public.invite_preview(':writerToken')", { rows: 0 });
add("a signed-out visitor cannot create a shop", "anon", "select public.create_shop('x', 'x')", { error: denied });
add("a signed-out visitor cannot create an invite", "anon", "select public.create_invite('z@example.invalid', 'owner')", { error: denied });

// Core records. Each shop gets a customer, a vehicle and an order.
const later = "'2030-01-02 16:00'";
for (const [who, key] of [["ownerA", "A"], ["ownerB", "B"]] as const) {
  add(`${key} adds a customer`, who, `insert into public.customers (shop_id, name) values (':${key}', 'Customer ${key}') returning id`, { rows: 1, save: `cust${key}` });
  add(`${key} adds a vehicle`, who, `select public.add_vehicle(':cust${key}', 2019, 'Honda', 'Civic', '', 'vin${key}', '', 1000)`, { rows: 1, save: `car${key}` });
  add(`${key} opens an order`, who, `select public.create_order(':car${key}', 'Brakes squeak', 1200, ${later})`, { rows: 1, save: `order${key}` });
}
add("order numbers start at 1001 in each shop", "admin", "select 1 from public.repair_orders where id in (':orderA', ':orderB') and number = 1001", { rows: 2 });

const records = ["customers", "vehicles", "vehicle_ownership", "repair_orders"];
for (const table of records) {
  add(`A sees only its own ${table}`, "ownerA", `select id from public.${table}`, { rows: 1 });
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot delete B's ${table}`, "ownerA", `delete from public.${table} where shop_id = ':B'`, { error: denied });
}

add("A cannot insert a customer into B", "ownerA", "insert into public.customers (shop_id, name) values (':B', 'Planted')", { error: denied });
add("A cannot insert a vehicle directly", "ownerA", "insert into public.vehicles (shop_id, year, make, model) values (':B', 2000, 'x', 'y')", { error: denied });
add("A cannot insert ownership directly", "ownerA", "insert into public.vehicle_ownership (shop_id, vehicle_id, customer_id, started_on) values (':B', ':carB', ':custB', '2020-01-01')", { error: denied });
add("A cannot insert an order directly", "ownerA", "insert into public.repair_orders (shop_id, number, customer_id, vehicle_id, opened_on, promised_at, concern, mileage_in) values (':B', 9, ':custB', ':carB', now(), now(), 'x', 1)", { error: denied });
add("A cannot update B's customer", "ownerA", "update public.customers set name = 'Taken' where id = ':custB'", { rows: 0 });
add("A cannot move its customer into B", "ownerA", "update public.customers set shop_id = ':B' where id = ':custA'", { error: denied });
add("A cannot update B's vehicle", "ownerA", "update public.vehicles set plate = 'TAKEN' where id = ':carB'", { rows: 0 });
add("A cannot update B's ownership", "ownerA", "update public.vehicle_ownership set ended_on = now() where shop_id = ':B'", { error: denied });
add("A cannot update B's order", "ownerA", "update public.repair_orders set stage = 'closed' where id = ':orderB'", { error: denied });

add("A cannot add a vehicle for B's customer", "ownerA", "select public.add_vehicle(':custB', 2019, 'Kia', 'Rio')", { error: "not found" });
add("A cannot transfer B's vehicle", "ownerA", "select public.transfer_vehicle(':carB', ':custA', current_date - 1)", { error: "not found" });
add("A cannot hand its vehicle to B's customer", "ownerA", "select public.transfer_vehicle(':carA', ':custB', current_date - 1)", { error: "not found" });
add("A cannot open an order on B's vehicle", "ownerA", `select public.create_order(':carB', 'x', 1, ${later})`, { error: "not found" });
add("A cannot edit B's order", "ownerA", `select public.update_order(':orderB', null, null, ${later}, 'x', '', '')`, { error: "not found" });
add("A cannot move B's order", "ownerA", "select public.move_order(':orderB', 'closed')", { error: "not found" });
add("A cannot assign B's owner to a job", "ownerA", `select public.update_order(':orderA', '${users.ownerB}', null, ${later}, 'x', '', '')`, { error: "not on your staff" });
for (const call of ["add_vehicle(':custA', 2019, 'a', 'b')", "transfer_vehicle(':carA', ':custA', current_date)", `create_order(':carA', 'x', 1, ${later})`, "move_order(':orderA', 'closed')"]) {
  add(`a stranger cannot call ${call.split("(")[0]}`, "outsider", `select public.${call}`, { error: "Only an owner|not found" });
  add(`a signed-out visitor cannot call ${call.split("(")[0]}`, "anon", `select public.${call}`, { error: denied });
}
add("B's records are unchanged", "admin", "select 1 from public.repair_orders o join public.customers c on c.id = o.customer_id join public.vehicles v on v.id = o.vehicle_id where o.id = ':orderB' and o.stage = 'estimate' and c.name = 'Customer B' and v.plate = ''", { rows: 1 });
add("an order cannot point at another shop's vehicle", "admin", "update public.repair_orders set vehicle_id = ':carB' where id = ':orderA'", { error: "foreign key" });
add("ownership cannot point at another shop's customer", "admin", "update public.vehicle_ownership set customer_id = ':custB' where vehicle_id = ':carA'", { error: "foreign key" });

// The desk and the technician
add("a writer sees the shop's orders", "writer", "select id from public.repair_orders", { rows: 1 });
add("a writer adds a second customer", "writer", "insert into public.customers (shop_id, name) values (':A', 'Second') returning id", { rows: 1, save: "second" });
add("a VIN is used once", "writer", "select public.add_vehicle(':second', 2020, 'a', 'b', '', 'VINA')", { error: "already on file" });
add("a transfer cannot be dated in the future", "writer", "select public.transfer_vehicle(':carA', ':second', current_date + 30)", { error: "future" });

add("an unassigned technician sees no orders", "techA", "select id from public.repair_orders", { rows: 0 });
add("an unassigned technician sees no vehicles", "techA", "select id from public.vehicles", { rows: 0 });
add("an unassigned technician cannot move an order", "techA", "select public.move_order(':orderA', 'in_progress')", { error: "not found" });
add("a writer assigns the job and a bay", "writer", `select public.update_order(':orderA', '${users.techA}', 2, ${later}, 'Brakes squeak', 'Check rotors', 'Waiting for a start')`, { rows: 1 });
add("the technician sees the assigned order", "techA", "select id from public.repair_orders", { rows: 1 });
add("the technician sees its vehicle", "techA", "select id from public.vehicles", { rows: 1 });
add("a technician never sees customers", "techA", "select id from public.customers", { rows: 0 });
add("a technician never sees ownership", "techA", "select id from public.vehicle_ownership", { rows: 0 });
add("a technician cannot add a customer", "techA", "insert into public.customers (shop_id, name) values (':A', 'x')", { error: denied });
add("a technician cannot edit a vehicle", "techA", "update public.vehicles set plate = 'X' where id = ':carA'", { rows: 0 });
add("a technician cannot edit an order", "techA", `select public.update_order(':orderA', null, null, ${later}, 'x', '', '')`, { error: "Only an owner" });
add("a technician cannot open an order", "techA", `select public.create_order(':carA', 'x', 1, ${later})`, { error: "Only an owner" });
add("a technician cannot start unapproved work", "techA", "select public.move_order(':orderA', 'in_progress')", { error: "front desk" });
add("a writer marks it approved", "writer", "select public.move_order(':orderA', 'approved')", { rows: 1 });
add("changing stage clears the holding note", "admin", "select 1 from public.repair_orders where id = ':orderA' and hold_note = '' and bay = 2", { rows: 1 });
add("the technician starts it", "techA", "select public.move_order(':orderA', 'in_progress')", { rows: 1 });
add("a technician cannot close an order", "techA", "select public.move_order(':orderA', 'closed')", { error: "front desk" });

add("a writer opens a second order", "writer", `select public.create_order(':carA', 'Oil change', 1300, ${later})`, { rows: 1, save: "extraOrder" });
add("a bay holds one car", "writer", `select public.update_order(':extraOrder', null, 2, ${later}, 'Oil change', '', '')`, { error: "already has a car" });
add("the technician still sees one order", "techA", "select id from public.repair_orders", { rows: 1 });
add("the technician finishes", "techA", "select public.move_order(':orderA', 'ready')", { rows: 1 });
add("a finished car leaves its bay", "admin", "select 1 from public.repair_orders where id = ':orderA' and bay is null", { rows: 1 });
add("promised times are stored from the shop's clock", "admin", "select 1 from public.repair_orders where id = ':orderA' and promised_at = '2030-01-02 21:00+00'", { rows: 1 });
add("a transfer keeps the history", "writer", "select public.transfer_vehicle(':carA', ':second', (now() at time zone 'America/New_York')::date)", { rows: 1 });
add("both owners stay on record", "writer", "select id from public.vehicle_ownership where vehicle_id = ':carA'", { rows: 2 });
add("only one of them is current", "writer", "select id from public.vehicle_ownership where vehicle_id = ':carA' and ended_on is null and customer_id = ':second'", { rows: 1 });
add("the old order keeps its customer", "writer", "select id from public.repair_orders where id = ':orderA' and customer_id = ':custA'", { rows: 1 });
// Phase 4: money. Nothing is written directly; every change goes through a function.
const today = "(now() at time zone 'America/New_York')::date";
add("shop A taxes parts at 7.5% and not labor", "admin", "update public.shops set tax_rate_bps = 750, tax_parts = true, tax_labor = false where id = ':A'", { rows: 1 });

// Jobs and lines, with cost and price copied onto each line.
add("a writer adds a job", "writer", "select public.add_job(':orderA', 'Front brakes', 'Pads are thin')", { rows: 1, save: "jobMain" });
add("a writer adds labor", "writer", "select public.add_line(':jobMain', 'labor', 'Brake labor', 150, 6000, 14000)", { rows: 1, save: "lnLabor" });
add("a writer adds a part", "writer", "select public.add_line(':jobMain', 'part', 'Pad set', 33, 450, 999)", { rows: 1, save: "lnPart" });
add("cost is copied onto the line", "admin", "select 1 from public.line_items where id = ':lnLabor' and unit_cost_cents = 6000 and unit_price_cents = 14000 and qty_hundredths = 150", { rows: 1 });
add("a negative price is refused", "writer", "select public.add_line(':jobMain', 'fee', 'Bad', 100, 0, -5)", { error: "check constraint" });
add("a zero quantity is refused", "writer", "select public.add_line(':jobMain', 'fee', 'Bad', 0, 0, 5)", { error: "check constraint" });
add("a job needs a line before it can be approved", "writer", "select public.add_job(':orderA', 'Empty job', '')", { rows: 1, save: "jobPending" });
add("an empty job cannot be approved", "writer", "select public.decide_job(':jobPending', 'approved')", { error: "at least one line" });
add("a job can wait with a line", "writer", "select public.add_line(':jobPending', 'part', 'Wiper blades', 200, 700, 1500)", { rows: 1, save: "lnPending" });
add("a writer approves the job by phone", "writer", "select public.decide_job(':jobMain', 'approved')", { rows: 1 });
add("the approval records who answered", "admin", "select 1 from public.jobs where id = ':jobMain' and approval = 'approved' and decided_by = 'staff' and decided_at is not null", { rows: 1 });
add("an approved job's lines are locked", "writer", "select public.add_line(':jobMain', 'fee', 'Sneaky', 100, 0, 9900)", { error: "answered" });
add("a writer can reopen an approved job", "writer", "select public.decide_job(':jobMain', 'pending')", { rows: 1 });
add("a reopened job can take a line", "writer", "select public.add_line(':jobMain', 'fee', 'Shop supplies', 100, 800, 1500)", { rows: 1, save: "lnFee" });
add("a writer removes a line from an open job", "writer", "select public.remove_line(':lnFee')", { rows: 1 });
add("and adds it again", "writer", "select public.add_line(':jobMain', 'fee', 'Shop supplies', 100, 800, 1500)", { rows: 1 });
add("the job is approved again", "writer", "select public.decide_job(':jobMain', 'approved')", { rows: 1 });
add("a second job is declined", "writer", "select public.add_job(':orderA', 'Alignment', '')", { rows: 1, save: "jobDeclined" });
add("it has a line", "writer", "select public.add_line(':jobDeclined', 'labor', 'Alignment', 100, 3000, 50000)", { rows: 1 });
add("the customer declines it by phone", "writer", "select public.decide_job(':jobDeclined', 'declined')", { rows: 1 });

// Technicians
add("a technician cannot add a job", "techA", "select public.add_job(':orderA', 'x', '')", { error: "Only an owner" });
add("a technician cannot add a line", "techA", "select public.add_line(':jobMain', 'fee', 'x', 100, 0, 1)", { error: "Only an owner" });
add("a technician cannot answer for the customer", "techA", "select public.decide_job(':jobPending', 'approved')", { error: "Only an owner" });
add("a technician cannot send an invoice", "techA", "select public.send_invoice(':orderA')", { error: "Only an owner" });
add("a technician cannot make a link", "techA", "select public.create_approval_link(':orderA')", { error: "Only an owner" });
add("a technician sees only the approved job", "techA", "select id from public.jobs", { rows: 1 });
add("a technician sees no lines, so no prices or cost", "techA", "select id from public.line_items", { rows: 0 });
add("a technician sees no invoices", "techA", "select id from public.invoices", { rows: 0 });
add("a technician sees no payments", "techA", "select id from public.payments", { rows: 0 });
add("a technician sees no links", "techA", "select id from public.approval_links", { rows: 0 });

// Invoices
add("an invoice cannot go out for another shop's order", "ownerA", "select public.send_invoice(':orderB')", { error: "not found" });
add("a writer sends the invoice", "writer", "select public.send_invoice(':orderA')", { rows: 1, save: "invMain" });
add("invoice totals are right to the cent", "admin", "select 1 from public.invoices where id = ':invMain' and number = 2001 and kind = 'invoice' and subtotal_cents = 22830 and tax_cents = 25 and total_cents = 22855", { rows: 1 });
add("only approved lines are copied", "admin", "select 1 from public.invoice_lines where invoice_id = ':invMain'", { rows: 3 });
add("the invoice keeps the tax rules it was sent with", "admin", "select 1 from public.invoices where id = ':invMain' and tax_rate_bps = 750 and tax_parts and not tax_labor", { rows: 1 });
add("declined and waiting jobs are not invoiced", "admin", "select 1 from public.jobs where id in (':jobDeclined', ':jobPending') and invoice_id is null", { rows: 2 });
add("nothing new means nothing to send", "writer", "select public.send_invoice(':orderA')", { error: "no approved work" });
add("a sent invoice cannot be edited", "admin", "update public.invoices set total_cents = 1, subtotal_cents = 1, tax_cents = 0 where id = ':invMain'", { error: "cannot be changed" });
add("a sent invoice cannot be deleted", "admin", "delete from public.invoices where id = ':invMain'", { error: "cannot be changed" });
add("its lines cannot be edited", "admin", "update public.invoice_lines set unit_price_cents = 1 where invoice_id = ':invMain'", { error: "cannot be changed" });
add("its lines cannot be deleted", "admin", "delete from public.invoice_lines where invoice_id = ':invMain'", { error: "cannot be changed" });
add("invoices cannot be truncated", "admin", "truncate public.invoices cascade", { error: "cannot be changed" });
add("a writer cannot edit it through the API", "writer", "update public.invoices set total_cents = 1 where id = ':invMain'", { error: denied });
add("a sent job cannot be reopened", "writer", "select public.decide_job(':jobMain', 'pending')", { error: "sent invoice" });
add("a sent job takes no new lines", "writer", "select public.add_line(':jobMain', 'fee', 'Late', 100, 0, 100)", { error: "answered" });
add("a sent job's lines cannot be removed", "writer", "select public.remove_line(':lnLabor')", { error: "answered" });
add("later catalog changes cannot reach the invoice", "admin", "select 1 from public.invoice_lines where invoice_id = ':invMain' and unit_price_cents = 14000 and amount_cents = 21000", { rows: 1 });

// A supplement for work found later
add("more work is found", "writer", "select public.add_job(':orderA', 'Rear brake hose', 'Cracked')", { rows: 1, save: "jobSupp" });
add("with a part", "writer", "select public.add_line(':jobSupp', 'part', 'Brake hose', 100, 2000, 5000)", { rows: 1 });
add("unapproved work is not billed", "writer", "select public.send_invoice(':orderA')", { error: "no approved work" });
add("the customer approves it", "writer", "select public.decide_job(':jobSupp', 'approved')", { rows: 1 });
add("it goes out as a supplement", "writer", "select public.send_invoice(':orderA')", { rows: 1, save: "invSupp" });
add("the supplement is numbered and taxed on its own", "admin", "select 1 from public.invoices where id = ':invSupp' and number = 2002 and kind = 'supplement' and subtotal_cents = 5000 and tax_cents = 375 and total_cents = 5375", { rows: 1 });
add("the first invoice is untouched", "admin", "select 1 from public.invoices where id = ':invMain' and total_cents = 22855 and kind = 'invoice'", { rows: 1 });

// Payments, recorded by hand
add("a payment over the balance is refused", "writer", `select public.record_payment(':invMain', 99999999, 'Cash', ${today}, '')`, { error: "more than" });
add("a payment dated in the future is refused", "writer", `select public.record_payment(':invMain', 100, 'Cash', ${today} + 3, '')`, { error: "future" });
add("a zero payment is refused", "writer", `select public.record_payment(':invMain', 0, 'Cash', ${today}, '')`, { error: "check constraint" });
add("an unknown method is refused", "writer", `select public.record_payment(':invMain', 100, 'Bitcoin', ${today}, '')`, { error: "invalid input" });
add("a payment can be recorded as Other", "writer", `select public.record_payment(':invMain', 1, 'Other', ${today}, 'Gift card')`, { rows: 1 });
add("a technician cannot record a payment", "techA", `select public.record_payment(':invMain', 100, 'Cash', ${today}, '')`, { error: "Only an owner" });
add("a writer records a part payment", "writer", `select public.record_payment(':invMain', 10000, 'Check', ${today}, 'Check 1042')`, { rows: 1, save: "payOne" });
add("the rest can be paid", "writer", `select public.record_payment(':invMain', 12854, 'Cash', ${today}, '')`, { rows: 1, save: "payTwo" });
add("a paid invoice takes no more", "writer", `select public.record_payment(':invMain', 2, 'Cash', ${today}, '')`, { error: "more than" });
add("a payment cannot be edited", "admin", "update public.payments set amount_cents = 1 where id = ':payTwo'", { error: "cannot be edited" });
add("a payment cannot be deleted", "admin", "delete from public.payments where id = ':payTwo'", { error: "cannot be deleted" });
add("a writer cannot void a payment", "writer", "select public.void_payment(':payOne')", { error: "Only an owner" });
add("an owner voids a mistaken payment", "ownerA", "select public.void_payment(':payOne')", { rows: 1 });
add("a payment is voided only once", "ownerA", "select public.void_payment(':payOne')", { error: "not found" });
add("a voided payment cannot be changed back", "admin", "update public.payments set voided_at = null where id = ':payOne'", { error: "cannot be edited" });
add("the voided amount is owed again", "writer", `select public.record_payment(':invMain', 10000, 'Cash', ${today}, '')`, { rows: 1 });

// The customer approval link, on a fresh estimate
add("a writer opens an estimate", "writer", `select public.create_order(':carA', 'Check engine light', 1400, ${later})`, { rows: 1, save: "estOrder" });
add("a link needs work to approve", "writer", "select public.create_approval_link(':estOrder')", { error: "no job waiting" });
add("job one", "writer", "select public.add_job(':estOrder', 'Spark plugs', 'Misfire on cylinder 3')", { rows: 1, save: "jobOne" });
add("line one", "writer", "select public.add_line(':jobOne', 'labor', 'Replace plugs', 100, 5000, 12000)", { rows: 1, save: "lnOne" });
add("job two", "writer", "select public.add_job(':estOrder', 'Air filter', '')", { rows: 1, save: "jobTwo" });
add("line two", "writer", "select public.add_line(':jobTwo', 'part', 'Air filter', 100, 700, 1800)", { rows: 1 });
add("a draft job with no lines", "writer", "select public.add_job(':estOrder', 'Draft only', '')", { rows: 1 });
add("a stranger cannot make a link", "outsider", "select public.create_approval_link(':estOrder')", { error: "Only an owner|not found" });
add("another shop cannot make a link", "ownerB", "select public.create_approval_link(':estOrder')", { error: "not found" });
add("a writer makes the link", "writer", "select public.create_approval_link(':estOrder')", { rows: 1, save: "linkOne" });
add("the token is 32 random bytes", "admin", "select 1 where ':linkOne' ~ '^[0-9a-f]{64}$'", { rows: 1 });
add("only a hash is stored", "admin", "select 1 from public.approval_links where order_id = ':estOrder' and token_hash = sha256(convert_to(':linkOne', 'UTF8')) and expires_at > now() + interval '6 days'", { rows: 1 });
add("sending the link moves the order along", "admin", "select 1 from public.repair_orders where id = ':estOrder' and stage = 'approval'", { rows: 1 });
add("a signed-out customer can open it", "anon", "select public.customer_estimate(':linkOne')", { rows: 1 });
add("it shows both jobs", "anon", "select 1 where jsonb_array_length(public.customer_estimate(':linkOne')->'jobs') = 2", { rows: 1 });
add("it carries exactly these fields", "anon", "select 1 where (select array_agg(k order by k) from jsonb_object_keys(public.customer_estimate(':linkOne')) k) = array['concern','expiresAt','firstName','invoices','jobs','number','promised','promisedPassed','shop','tax','vehicle']", { rows: 1 });
add("jobs carry exactly these fields", "anon", "select 1 where (select array_agg(k order by k) from jsonb_object_keys(public.customer_estimate(':linkOne')->'jobs'->0) k) = array['approval','id','lines','note','title']", { rows: 1 });
add("lines carry exactly these fields, with no cost", "anon", "select 1 where (select array_agg(k order by k) from jsonb_object_keys(public.customer_estimate(':linkOne')->'jobs'->0->'lines'->0) k) = array['description','id','kind','qtyHundredths','unitPriceCents']", { rows: 1 });
add("the shop shows only its name, phone and address", "anon", "select 1 where (select array_agg(k order by k) from jsonb_object_keys(public.customer_estimate(':linkOne')->'shop') k) = array['address','name','phone']", { rows: 1 });
add("no cost, notes or contact details leak", "anon", "select 1 where public.customer_estimate(':linkOne')::text !~* 'cost|internal|hold|email|vin|plate|Check rotors|Waiting for a start'", { rows: 1 });
add("a wrong token shows nothing", "anon", "select 1 where public.customer_estimate('not-a-token') is null", { rows: 1 });
add("an empty token shows nothing", "anon", "select 1 where public.customer_estimate('') is null", { rows: 1 });
add("a link cannot reach the table", "anon", "select id from public.approval_links", { error: denied });
add("a writer cannot read token hashes", "writer", "select token_hash from public.approval_links", { error: denied });
add("a writer can see that a link exists", "writer", "select id from public.approval_links where order_id = ':estOrder'", { rows: 1 });
add("an answer must be approve or decline", "anon", "select public.customer_answer(':linkOne', jsonb_build_object(':jobOne', 'maybe'))", { error: "approve or not now" });
add("an empty answer is refused", "anon", "select public.customer_answer(':linkOne', '{}'::jsonb)", { error: "Choose an answer" });
add("a customer cannot answer with a wrong token", "anon", "select public.customer_answer('nope', jsonb_build_object(':jobOne', 'approved'))", { error: "no longer valid" });
add("a customer cannot answer for a job on an invoice", "anon", "select public.customer_answer(':linkOne', jsonb_build_object(':jobMain', 'declined'))", { error: "already answered" });
add("another shop's owner builds its own link", "ownerB", "select public.add_job(':orderB', 'Brake fluid', '')", { rows: 1, save: "jobCee" });
add("with a line", "ownerB", "select public.add_line(':jobCee', 'part', 'Fluid', 100, 500, 1200)", { rows: 1 });
add("and a link", "ownerB", "select public.create_approval_link(':orderB')", { rows: 1, save: "linkBee" });
add("link A cannot answer shop B's job", "anon", "select public.customer_answer(':linkOne', jsonb_build_object(':jobCee', 'approved'))", { error: "already answered" });
add("link B cannot answer shop A's job", "anon", "select public.customer_answer(':linkBee', jsonb_build_object(':jobOne', 'approved'))", { error: "already answered" });
add("link B shows nothing from shop A", "anon", "select 1 where public.customer_estimate(':linkBee')::text !~ 'Test Shop A|Customer A|Spark plugs'", { rows: 1 });
add("an expired link stops working", "admin", "update public.approval_links set expires_at = now() - interval '1 minute' where order_id = ':estOrder'", { rows: 1 });
add("an expired link shows nothing", "anon", "select 1 where public.customer_estimate(':linkOne') is null", { rows: 1 });
add("an expired link cannot answer", "anon", "select public.customer_answer(':linkOne', jsonb_build_object(':jobOne', 'approved'))", { error: "no longer valid" });
// Customer links the server can show again: made from a token the server derives; the database keeps only its hash.
add("the writer makes a rebuildable link", "writer", "select public.create_derived_link(':estOrder', '00000000-0000-4000-8000-0000000000f1', sha256(convert_to('derived-token-one', 'UTF8')))", { rows: 1 });
add("the customer opens it", "anon", "select 1 where public.customer_estimate('derived-token-one') is not null", { rows: 1 });
add("the desk sees the live link, and that it can be rebuilt", "writer", "select id from public.live_link(':estOrder') where derived and id = '00000000-0000-4000-8000-0000000000f1'", { rows: 1 });
add("only the hash is stored", "admin", "select 1 from public.approval_links where id = '00000000-0000-4000-8000-0000000000f1' and token_hash = sha256(convert_to('derived-token-one', 'UTF8'))", { rows: 1 });
add("B cannot see A's live link", "ownerB", "select id from public.live_link(':estOrder')", { rows: 0 });
add("a technician cannot see live links", "techA", "select id from public.live_link(':estOrder')", { error: "Only an owner" });
add("a signed-out visitor cannot see live links", "anon", "select id from public.live_link(':estOrder')", { error: denied });
add("B cannot make a link on A's order", "ownerB", "select public.create_derived_link(':estOrder', gen_random_uuid(), sha256('x'::bytea))", { error: "not found" });
add("a technician cannot make links", "techA", "select public.create_derived_link(':estOrder', gen_random_uuid(), sha256('x'::bytea))", { error: "Only an owner" });
add("a signed-out visitor cannot make links", "anon", "select public.create_derived_link(':estOrder', gen_random_uuid(), sha256('x'::bytea))", { error: denied });
add("a hash must be a real hash", "writer", "select public.create_derived_link(':estOrder', gen_random_uuid(), '\\x00'::bytea)", { error: "could not be made" });
add("a new link replaces it", "writer", "select public.create_derived_link(':estOrder', '00000000-0000-4000-8000-0000000000f2', sha256(convert_to('derived-token-two', 'UTF8')))", { rows: 1 });
add("the old link stops working", "anon", "select 1 where public.customer_estimate('derived-token-one') is null", { rows: 1 });
add("the new one works", "anon", "select 1 where public.customer_estimate('derived-token-two') is not null", { rows: 1 });

add("a writer sends a fresh link", "writer", "select public.create_approval_link(':estOrder')", { rows: 1, save: "linkTwo" });
add("the new link works", "anon", "select 1 where public.customer_estimate(':linkTwo') is not null", { rows: 1 });
add("a writer revokes it", "writer", "select public.revoke_approval_link(':estOrder')", { rows: 1 });
add("a revoked link shows nothing", "anon", "select 1 where public.customer_estimate(':linkTwo') is null", { rows: 1 });
add("a revoked link cannot answer", "anon", "select public.customer_answer(':linkTwo', jsonb_build_object(':jobOne', 'approved'))", { error: "no longer valid" });
add("another shop cannot revoke it", "ownerB", "select public.revoke_approval_link(':estOrder')", { rows: 1 });
add("a writer sends a third link", "writer", "select public.create_approval_link(':estOrder')", { rows: 1, save: "linkThree" });
add("only one link is live at a time", "admin", "select 1 from public.approval_links where order_id = ':estOrder' and revoked_at is null", { rows: 1 });
add("the customer answers both jobs", "anon", "select public.customer_answer(':linkThree', jsonb_build_object(':jobOne', 'approved', ':jobTwo', 'declined'))", { rows: 1 });
add("the answers are recorded as the customer's", "admin", "select 1 from public.jobs where id = ':jobOne' and approval = 'approved' and decided_by = 'customer' and decided_at is not null", { rows: 1 });
add("the declined job is recorded too", "admin", "select 1 from public.jobs where id = ':jobTwo' and approval = 'declined'", { rows: 1 });
add("a fully answered estimate is ready to work on", "admin", "select 1 from public.repair_orders where id = ':estOrder' and stage = 'approved'", { rows: 1 });
add("an answer cannot be changed through the link", "anon", "select public.customer_answer(':linkThree', jsonb_build_object(':jobOne', 'declined'))", { error: "already answered" });
add("the customer sees the recorded answers", "anon", "select 1 where public.customer_estimate(':linkThree')->'jobs'->0->>'approval' = 'approved'", { rows: 1 });
add("a signed-out visitor cannot add a job", "anon", "select public.add_job(':estOrder', 'x', '')", { error: denied });
add("a signed-out visitor cannot send an invoice", "anon", "select public.send_invoice(':orderA')", { error: denied });
add("a signed-out visitor cannot record a payment", "anon", `select public.record_payment(':invMain', 1, 'Cash', ${today}, '')`, { error: denied });

// Shop B's side, then every cross-shop attempt
add("B approves its job", "ownerB", "select public.decide_job(':jobCee', 'approved')", { rows: 1 });
add("B sends an invoice", "ownerB", "select public.send_invoice(':orderB')", { rows: 1, save: "invBee" });
add("B's invoice numbers start at 2001 too", "admin", "select 1 from public.invoices where id = ':invBee' and number = 2001 and shop_id = ':B'", { rows: 1 });
add("A cannot add a job to B's order", "ownerA", "select public.add_job(':orderB', 'x', '')", { error: "not found" });
add("A cannot add a line to B's job", "ownerA", "select public.add_line(':jobCee', 'fee', 'x', 100, 0, 1)", { error: "not found" });
add("A cannot remove B's line", "ownerA", "select public.remove_line((select id from public.line_items where shop_id = ':B' limit 1))", { error: "not found" });
add("A cannot answer for B's job", "ownerA", "select public.decide_job(':jobCee', 'declined')", { error: "not found" });
add("A cannot pay B's invoice", "ownerA", `select public.record_payment(':invBee', 100, 'Cash', ${today}, '')`, { error: "not found" });
add("A cannot void B's payment", "ownerA", "select public.void_payment(gen_random_uuid())", { error: "not found" });
add("A cannot link B's order", "ownerA", "select public.create_approval_link(':orderB')", { error: "not found" });
add("A cannot revoke B's link", "ownerA", "select public.revoke_approval_link(':orderB')", { rows: 1 });
add("B's link still works", "anon", "select 1 where public.customer_estimate(':linkBee') is not null", { rows: 1 });
add("B's payment is possible", "ownerB", `select public.record_payment(':invBee', 100, 'Cash', ${today}, '')`, { rows: 1 });

const money = ["jobs", "line_items", "invoices", "invoice_lines", "payments", "approval_links"];
for (const table of money) {
  add(`A sees its own ${table}`, "ownerA", `select 1 where exists (select 1 from public.${table})`, { rows: 1 });
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot insert into B's ${table}`, "ownerA", `insert into public.${table} (shop_id) values (':B')`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot update B's ${table}`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':B'`, { error: denied });
  add(`A cannot update its own ${table} directly`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':A'`, { error: denied });
  add(`A cannot delete B's ${table}`, "ownerA", `delete from public.${table} where shop_id = ':B'`, { error: denied });
  add(`a signed-out visitor cannot write ${table}`, "anon", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
}
for (const table of ["line_items", "invoices", "invoice_lines", "payments", "approval_links"]) {
  add(`a technician sees no ${table}`, "techA", `select id from public.${table}`, { rows: 0 });
}
add("B's invoice is unchanged", "admin", "select 1 from public.invoices where id = ':invBee' and total_cents = 1200 and shop_id = ':B'", { rows: 1 });
add("an invoice cannot point at another shop's order", "admin", "insert into public.invoices (shop_id, order_id, number, kind, tax_rate_bps, tax_parts, tax_labor, subtotal_cents, tax_cents, total_cents) values (':A', ':orderB', 9, 'invoice', 0, true, true, 0, 0, 0)", { error: "foreign key" });
add("a line cannot point at another shop's job", "admin", "insert into public.line_items (shop_id, job_id, kind, description, qty_hundredths, unit_cost_cents, unit_price_cents, position) values (':A', ':jobCee', 'fee', 'x', 100, 0, 0, 9)", { error: "foreign key" });
add("a payment cannot point at another shop's invoice", "admin", "insert into public.payments (shop_id, invoice_id, amount_cents, method, received_on) values (':A', ':invBee', 1, 'Cash', current_date)", { error: "foreign key" });
add("a link cannot point at another shop's order", "admin", "insert into public.approval_links (shop_id, order_id, token_hash, expires_at) values (':A', ':orderB', '\\x01', now())", { error: "foreign key" });

// Phase 5: appointments, parts and the owner's report.
add("A books an appointment", "ownerA", `select public.book_appointment(':carA', 'Brake noise', '2030-01-02 09:00', 60, null)`, { rows: 1, save: "visitA" });
add("B books an appointment", "ownerB", `select public.book_appointment(':carB', 'Oil change', '2030-01-02 09:00', 30, null)`, { rows: 1, save: "visitB" });
add("the appointment time is kept in UTC for the shop's zone", "admin", "select 1 from public.appointments where id = ':visitA' and starts_at = '2030-01-02 14:00+00'", { rows: 1 });
add("A cannot book B's vehicle", "ownerA", `select public.book_appointment(':carB', 'x', '2030-01-02 09:00', 60, null)`, { error: "not found" });
add("a technician cannot be someone from another shop", "ownerA", `select public.book_appointment(':carA', 'x', '2030-01-02 09:00', 60, '${users.ownerB}')`, { error: "not on your staff" });
add("a technician cannot book", "techA", `select public.book_appointment(':carA', 'x', '2030-01-02 09:00', 60, null)`, { error: "Only an owner or service writer" });
add("a writer can book", "writer", `select public.book_appointment(':carA', 'Tires', '2030-01-02 11:00', 60, null)`, { rows: 1 });
add("A cannot confirm B's appointment", "ownerA", "select public.confirm_appointment(':visitB')", { error: "not found" });
add("A cannot cancel B's appointment", "ownerA", "select public.cancel_appointment(':visitB')", { error: "not found" });
add("A confirms its own", "ownerA", "select public.confirm_appointment(':visitA')", { rows: 1 });
add("an appointment cannot point at another shop's vehicle", "admin", "insert into public.appointments (shop_id, customer_id, vehicle_id, reason, starts_at) values (':A', ':custA', ':carB', 'x', now())", { error: "foreign key" });
add("A adds a part", "ownerA", "select public.add_part('Oil filter', 'OF-1', 'A1', 5, 2, 400, 900)", { rows: 1, save: "partA" });
add("B adds a part with the same number", "ownerB", "select public.add_part('Oil filter', 'OF-1', 'A1', 5, 2, 400, 900)", { rows: 1, save: "partB" });
add("A cannot repeat a part number", "ownerA", "select public.add_part('Other', 'OF-1', '', 1, 0, 1, 1)", { error: "already on file" });
add("A cannot adjust B's stock", "ownerA", "select public.adjust_stock(':partB', 1, 'Count')", { error: "not found" });
add("A cannot edit B's part", "ownerA", "select public.update_part(':partB', 'x', '', 0, 0, 0)", { error: "not found" });
add("stock cannot go below zero", "ownerA", "select public.adjust_stock(':partA', -6, 'Used')", { error: "only 5" });
add("stock moves", "ownerA", "select public.adjust_stock(':partA', -2, 'Recount after inventory')", { rows: 1 });
add("a move needs a reason", "ownerA", "select public.adjust_stock(':partA', -1, '  ')", { error: "Say why" });
add("a move cannot be zero", "ownerA", "select public.adjust_stock(':partA', 0, 'Nothing')", { error: "Choose how many" });
add("the reason is kept with who made the move", "admin", "select 1 from public.stock_moves where part_id = ':partA' and reason = 'Recount after inventory' and change = -2 and by_name <> ''", { rows: 1 });
add("and B's is untouched", "admin", "select 1 from public.parts where id = ':partB' and on_hand = 5 and shop_id = ':B'", { rows: 1 });
add("a technician cannot add a part", "techA", "select public.add_part('x', '', '', 1, 0, 1, 1)", { error: "Only an owner or service writer" });
add("a technician cannot adjust stock", "techA", "select public.adjust_stock(':partA', 1, 'Count')", { error: "Only an owner or service writer" });
add("an owner reads the report", "ownerA", `select public.shop_report(${today} - 30, ${today} + 1)`, { rows: 1 });
add("a writer cannot read the report", "writer", `select public.shop_report(${today} - 30, ${today} + 1)`, { error: "Only an owner" });
add("a technician cannot read the report", "techA", `select public.shop_report(${today} - 30, ${today} + 1)`, { error: "Only an owner" });
add("a signed-out visitor cannot read the report", "anon", `select public.shop_report(${today} - 30, ${today} + 1)`, { error: denied });
add("the report covers only the caller's shop", "ownerB", `select 1 where (public.shop_report(${today} - 30, ${today} + 1)->>'sales')::int = 1200`, { rows: 1 });
add("A's report is its own sales", "ownerA", `select 1 where (public.shop_report(${today} - 30, ${today} + 1)->>'sales')::int <> 1200`, { rows: 1 });
for (const table of ["appointments", "parts", "stock_moves"]) {
  add(`A sees its own ${table}`, "ownerA", `select 1 where exists (select 1 from public.${table})`, { rows: 1 });
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select id from public.${table}`, { rows: 0 });
  add(`a technician sees no ${table}`, "techA", `select id from public.${table}`, { rows: 0 });
  add(`a writer sees ${table}`, "writer", `select 1 where exists (select 1 from public.${table})`, { rows: 1 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot insert into B's ${table}`, "ownerA", `insert into public.${table} (shop_id) values (':B')`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot update B's ${table}`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':B'`, { error: denied });
  add(`A cannot delete B's ${table}`, "ownerA", `delete from public.${table} where shop_id = ':B'`, { error: denied });
  add(`A cannot delete its own ${table}`, "ownerA", `delete from public.${table} where shop_id = ':A'`, { error: denied });
  add(`a signed-out visitor cannot write ${table}`, "anon", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
}

// Phase 6: renaming oneself and adding a part line from stock.
add("a person renames themselves", "writer", "select public.rename_me('Wanda Writer')", { rows: 1 });
add("and only their own membership changes", "admin", `select 1 from public.memberships where name = 'Wanda Writer' and user_id = '${users.writer}'`, { rows: 1 });
add("a blank name is refused", "writer", "select public.rename_me('   ')", { error: "Enter your name" });
add("a stranger has no membership to rename", "outsider", "select public.rename_me('Nobody')", { error: "not on a shop" });
add("a signed-out visitor cannot rename", "anon", "select public.rename_me('x')", { error: denied });
add("A adds a job for stock", "ownerA", "select public.add_job(':orderA', 'Oil service', '')", { rows: 1, save: "jobStock" });
add("a part line comes off the shelf", "ownerA", "select public.add_part_line(':jobStock', ':partA', 100)", { rows: 1 });
add("the line copied cost and price", "admin", "select 1 from public.line_items where job_id = ':jobStock' and unit_cost_cents = 400 and unit_price_cents = 900 and qty_hundredths = 100", { rows: 1 });
add("and stock dropped by one", "admin", "select 1 from public.parts where id = ':partA' and on_hand = 2", { rows: 1 });
add("more than the shelf holds is refused", "ownerA", "select public.add_part_line(':jobStock', ':partA', 500)", { error: "only 2" });
add("a fraction of a part is refused", "ownerA", "select public.add_part_line(':jobStock', ':partA', 150)", { error: "whole units" });
add("A cannot take B's part", "ownerA", "select public.add_part_line(':jobStock', ':partB', 100)", { error: "not found" });
add("A cannot put a part on B's job", "ownerA", "select public.add_part_line(':jobCee', ':partA', 100)", { error: "not found" });
add("a technician cannot add a part line", "techA", "select public.add_part_line(':jobStock', ':partA', 100)", { error: "Only an owner or service writer" });
add("failed lines leave stock alone", "admin", "select 1 from public.parts where id = ':partA' and on_hand = 2 and shop_id = ':A'", { rows: 1 });

// Phase 7: front desk access, work log, draft line edits, intake, preferences.
add("a plain technician cannot toggle front desk access", "techA", `update public.memberships set desk_access = true where user_id = '${users.techA}'`, { rows: 0 });
add("a writer cannot toggle it either", "writer", `update public.memberships set desk_access = true where user_id = '${users.techA}'`, { rows: 0 });
add("B cannot toggle it for A's technician", "ownerB", `update public.memberships set desk_access = true where user_id = '${users.techA}'`, { rows: 0 });
add("the owner gives the technician front desk access", "ownerA", `update public.memberships set desk_access = true where user_id = '${users.techA}'`, { rows: 1 });
add("who can then book an appointment", "techA", "select public.book_appointment(':carA', 'Tires', '2030-01-03 09:00', 60, null)", { rows: 1 });
add("and see every order", "techA", "select 1 where (select count(*) from public.repair_orders) >= 1", { rows: 1 });
add("but still cannot read the owner report", "techA", `select public.shop_report(${today} - 30, ${today} + 1)`, { error: "Only an owner" });
add("the owner takes it away again", "ownerA", `update public.memberships set desk_access = false where user_id = '${users.techA}'`, { rows: 1 });
add("and the technician is a plain technician again", "techA", "select public.book_appointment(':carA', 'Tires', '2030-01-03 09:00', 60, null)", { error: "Only an owner or service writer" });
add("the owner assigns the order to the technician", "ownerA", `select public.update_order(':orderA', '${users.techA}', null, ${later}, 'x', '', '')`, { rows: 1 });
add("the technician sees stock without prices", "techA", "select id, name, sku, location, on_hand from public.stock_list()", { rows: 1 });
add("stock lists stay inside the shop", "ownerB", "select 1 from public.stock_list() where id = ':partA'", { rows: 0 });
add("the technician logs a note", "techA", "select public.log_note(':orderA', 'Replaced the left front tire')", { rows: 1 });
add("and a part from stock", "techA", "select public.log_part(':orderA', ':partA', 1)", { rows: 1, save: "logPart" });
add("stock dropped", "admin", "select 1 from public.parts where id = ':partA' and on_hand = 1", { rows: 1 });
add("more than the shelf holds is refused", "techA", "select public.log_part(':orderA', ':partA', 5)", { error: "Only 1" });
add("a blank note is refused", "techA", "select public.log_note(':orderA', '  ')", { error: "Write what you did" });
add("the technician reads the log, without money", "techA", "select id, kind, body, part_name, qty from public.my_work_log(':orderA')", { rows: 2 });
add("the technician cannot read the table", "techA", "select id from public.work_log", { rows: 0 });
add("B cannot log on A's order", "ownerB", "select public.log_note(':orderA', 'x')", { error: "not found" });
add("A cannot log on B's order", "ownerA", "select public.log_note(':orderB', 'x')", { error: "not found" });
add("B cannot read A's log", "ownerB", "select 1 from public.my_work_log(':orderA')", { error: "not found" });
add("A cannot take B's part", "ownerA", "select public.log_part(':orderA', ':partB', 1)", { error: "not found" });
add("the desk sees the log with cost", "ownerA", "select 1 from public.work_log where kind = 'part' and unit_cost_cents = 400", { rows: 1 });
add("the technician cannot bill", "techA", "select public.bill_log_part(':logPart', ':jobStock')", { error: "Only an owner or service writer" });
add("B cannot bill A's part", "ownerB", "select public.bill_log_part(':logPart', ':jobCee')", { error: "not found" });
add("the desk bills it onto a job", "ownerA", "select public.bill_log_part(':logPart', ':jobStock')", { rows: 1 });
add("a part is billed only once", "ownerA", "select public.bill_log_part(':logPart', ':jobStock')", { error: "already handled" });
add("the billed line copied the cost", "admin", "select 1 from public.line_items where job_id = ':jobStock' and unit_cost_cents = 400 and unit_price_cents = 900 and qty_hundredths = 100 and shop_id = ':A' having count(*) >= 2", { rows: 1 });
add("a draft line can be edited", "ownerA", "select public.update_line((select id from public.line_items where job_id = ':jobStock' order by position limit 1), 'Edited', 200, 100, 500)", { rows: 1 });
add("the edit is stored", "admin", "select 1 from public.line_items where job_id = ':jobStock' and description = 'Edited' and qty_hundredths = 200 and unit_price_cents = 500", { rows: 1 });
add("A cannot edit B's line", "ownerA", "select public.update_line((select id from public.line_items where shop_id = ':B' limit 1), 'x', 100, 0, 0)", { error: "not found" });
add("a technician cannot edit a line", "techA", "select public.update_line((select id from public.line_items where job_id = ':jobStock' limit 1), 'x', 100, 0, 0)", { error: "Only an owner or service writer" });
add("intake makes a customer, car and order at once", "ownerA", `select public.intake('Ina Intake', '555-0101', '', 'Text', 2018, 'Toyota', 'Camry', '', '', 'INA123', 42000, 'Brakes grind', ${later})`, { rows: 1 });
add("all three exist", "admin", "select 1 from public.customers c join public.vehicle_ownership o on o.customer_id = c.id and o.ended_on is null join public.vehicles v on v.id = o.vehicle_id join public.repair_orders r on r.vehicle_id = v.id where c.name = 'Ina Intake' and v.plate = 'INA123' and r.concern = 'Brakes grind' and c.shop_id = ':A'", { rows: 1 });
add("a customer alone is allowed", "ownerA", `select public.intake('Sole Customer', '', '', 'Call', null, '', '', '', '', '', 0, '', ${later})`, { rows: 1 });
add("and has no car or order", "admin", "select 1 from public.customers c where c.name = 'Sole Customer' and not exists (select 1 from public.vehicle_ownership o where o.customer_id = c.id)", { rows: 1 });
add("a bad car rolls the customer back", "ownerA", `select public.intake('Rolled Back', '', '', 'Call', 1800, 'Ford', 'F-150', '', '', '', 0, '', ${later})`, { error: "violates check" });
add("a technician cannot use intake", "techA", `select public.intake('Nope', '', '', 'Call', null, '', '', '', '', '', 0, '', ${later})`, { error: "Only an owner or service writer" });
add("a signed-out visitor cannot use intake", "anon", `select public.intake('Nope', '', '', 'Call', null, '', '', '', '', '', 0, '', ${later})`, { error: denied });
add("a person saves their screen layout", "writer", "select public.save_prefs('{\"today\": {\"hidden\": [\"bays\"]}}')", { rows: 1 });
add("it lands on their own membership only", "admin", `select 1 from public.memberships where prefs ? 'today' and user_id = '${users.writer}'`, { rows: 1 });
add("nobody else's layout changed", "admin", `select 1 from public.memberships where prefs ? 'today' and shop_id = (select shop_id from public.memberships where user_id = '${users.writer}')`, { rows: 1 });
add("a layout must be an object", "writer", "select public.save_prefs('[1,2]')", { error: "could not be saved" });
add("a tour is marked once", "writer", "select public.mark_tour('board')", { rows: 1 });
add("marking it again changes nothing", "writer", "select public.mark_tour('board')", { rows: 1 });
add("it is recorded once", "admin", `select 1 from public.memberships where tours_seen = array['board'] and user_id = '${users.writer}'`, { rows: 1 });
add("tours can be replayed", "writer", "select public.reset_tours()", { rows: 1 });
add("a signed-out visitor cannot save a layout", "anon", "select public.save_prefs('{}')", { error: denied });
add("a signed-in person cannot attach staff", "ownerA", "select public.attach_staff(gen_random_uuid(), ':A', 'x', 'technician', 'x', 'x')", { error: denied });
add("a password change clears the flag", "writer", "select public.password_changed()", { rows: 1 });
for (const table of ["work_log"]) {
  add(`A sees its own ${table}`, "ownerA", `select 1 where exists (select 1 from public.${table})`, { rows: 1 });
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot insert into B's ${table}`, "ownerA", `insert into public.${table} (shop_id) values (':B')`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot update B's ${table}`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':B'`, { error: denied });
  add(`A cannot delete B's ${table}`, "ownerA", `delete from public.${table} where shop_id = ':B'`, { error: denied });
  add(`A cannot delete its own ${table}`, "ownerA", `delete from public.${table} where shop_id = ':A'`, { error: denied });
}
add("a log entry cannot point at another shop's order", "admin", "insert into public.work_log (shop_id, order_id, author_name, kind, body) values (':A', ':orderB', 'x', 'note', 'x')", { error: "foreign key" });

// Technicians see each line's description and quantity through a function, never cost, price or totals.
add("the technician sees what to do on their order", "techA", "select 1 where exists (select 1 from public.job_lines_for_work(':orderA'))", { rows: 1 });
add("the technician's lines carry no money", "admin", "select 1 from pg_proc where proname = 'job_lines_for_work' and array_to_string(proargnames, ',') !~ '(cost|price|amount|total|tax|subtotal)'", { rows: 1 });
add("the technician still cannot read line items", "techA", "select id from public.line_items", { rows: 0 });
add("a technician cannot see lines on another shop's order", "techA", "select * from public.job_lines_for_work(':orderB')", { error: "not found" });
add("a stranger cannot see the lines", "outsider", "select * from public.job_lines_for_work(':orderA')", { error: "not found" });
add("a signed-out visitor cannot see the lines", "anon", "select * from public.job_lines_for_work(':orderA')", { error: denied });
add("the technician sees lines of approved work", "techA", "select 1 where exists (select 1 from public.job_lines_for_work(':orderA') where job_id = ':jobMain')", { rows: 1 });
add("a declined job gives the technician nothing", "techA", "select * from public.job_lines_for_work(':orderA') where job_id = ':jobDeclined'", { rows: 0 });
add("the declined job does have a line", "admin", "select 1 from public.line_items where job_id = ':jobDeclined'", { rows: 1 });
add("a pending job gives the technician nothing", "techA", "select * from public.job_lines_for_work(':orderA') where job_id in (select id from public.jobs where order_id = ':orderA' and approval = 'pending')", { rows: 0 });
add("the order has a pending job with lines", "admin", "select 1 where exists (select 1 from public.jobs j join public.line_items l on l.job_id = j.id where j.order_id = ':orderA' and j.approval = 'pending')", { rows: 1 });

// Message templates (owner edits, desk reads) and the order history line for an opened message.
add("A saves a template", "ownerA", "select public.save_message_template('ready', 'Hi {first name}, your {car} is ready. {shop}')", { rows: 1 });
add("B saves its own", "ownerB", "select public.save_message_template('ready', 'B wording')", { rows: 1 });
add("a writer cannot change templates", "writer", "select public.save_message_template('ready', 'x')", { error: "Only an owner" });
add("a technician cannot change templates", "techA", "select public.save_message_template('ready', 'x')", { error: "Only an owner" });
add("an unknown template is refused", "ownerA", "select public.save_message_template('promo', 'x')", { error: "not found" });
add("a signed-out visitor cannot change templates", "anon", "select public.save_message_template('ready', 'x')", { error: denied });
add("the writer reads A's templates", "writer", "select kind from public.message_templates", { rows: 1 });
add("the technician reads no templates", "techA", "select kind from public.message_templates", { rows: 0 });
add("A cannot read B's templates", "ownerA", "select kind from public.message_templates where shop_id = ':B'", { rows: 0 });
add("B cannot read A's templates", "ownerB", "select kind from public.message_templates where shop_id = ':A'", { rows: 0 });
add("a stranger reads no templates", "outsider", "select kind from public.message_templates", { rows: 0 });
add("a signed-out visitor cannot read templates", "anon", "select kind from public.message_templates", { error: denied });
add("A cannot write templates directly", "ownerA", "insert into public.message_templates (shop_id, kind, body) values (':A', 'estimate', 'x')", { error: denied });
add("A cannot insert into B's templates", "ownerA", "insert into public.message_templates (shop_id, kind, body) values (':B', 'estimate', 'x')", { error: denied });
add("A cannot update B's templates", "ownerA", "update public.message_templates set body = 'taken' where shop_id = ':B'", { error: denied });
add("A cannot delete B's templates", "ownerA", "delete from public.message_templates where shop_id = ':B'", { error: denied });
add("B's wording is unchanged", "admin", "select 1 from public.message_templates where shop_id = ':B' and body = 'B wording'", { rows: 1 });
add("clearing a template goes back to the built-in one", "ownerB", "select public.save_message_template('ready', null)", { rows: 1 });
add("B's row is gone, A's stays", "admin", "select shop_id from public.message_templates where kind = 'ready' and shop_id in (':A', ':B')", { rows: 1 });
add("the writer notes a text was opened", "writer", "select public.log_message_opened(':orderA', 'Car ready text')", { rows: 1 });
add("a technician cannot add history", "techA", "select public.log_message_opened(':orderA', 'x')", { error: "Only an owner" });
add("B cannot add history to A's order", "ownerB", "select public.log_message_opened(':orderA', 'x')", { error: "not found" });
add("a signed-out visitor cannot add history", "anon", "select public.log_message_opened(':orderA', 'x')", { error: denied });
add("the line names who opened it", "admin", `select 1 from public.order_events where order_id = ':orderA' and kind = 'message_opened' and by_user = '${users.writer}' and by_name = 'Wanda Writer' and shop_id = ':A'`, { rows: 1 });
add("the technician reads no history", "techA", "select id from public.order_events", { rows: 0 });
for (const table of ["order_events"]) {
  add(`A sees its own ${table}`, "ownerA", `select 1 where exists (select 1 from public.${table})`, { rows: 1 });
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot insert into B's ${table}`, "ownerA", `insert into public.${table} (shop_id) values (':B')`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot update B's ${table}`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':B'`, { error: denied });
  add(`A cannot delete B's ${table}`, "ownerA", `delete from public.${table} where shop_id = ':B'`, { error: denied });
  add(`A cannot delete its own ${table}`, "ownerA", `delete from public.${table} where shop_id = ':A'`, { error: denied });
}

// A shop's own vehicle photos: private storage, one folder per shop, desk roles upload.
add("A uploads a photo into its own folder", "ownerA", "insert into storage.objects (bucket_id, name, owner) values ('vehicle-photos', ':A/:carA/front.jpg', auth.uid()) returning id", { rows: 1 });
add("A cannot upload into B's folder", "ownerA", "insert into storage.objects (bucket_id, name, owner) values ('vehicle-photos', ':B/:carA/front.jpg', auth.uid())", { error: denied });
add("A cannot upload a path outside the folders", "ownerA", "insert into storage.objects (bucket_id, name, owner) values ('vehicle-photos', 'loose.jpg', auth.uid())", { error: denied });
add("the technician cannot upload a photo", "techA", "insert into storage.objects (bucket_id, name, owner) values ('vehicle-photos', ':A/:carA/tech.jpg', auth.uid())", { error: denied });
add("A sees its own photo", "ownerA", "select id from storage.objects where bucket_id = 'vehicle-photos' and name = ':A/:carA/front.jpg'", { rows: 1 });
add("B cannot see A's photo", "ownerB", "select id from storage.objects where bucket_id = 'vehicle-photos' and name like ':A/%'", { rows: 0 });
add("a stranger cannot see A's photo", "outsider", "select id from storage.objects where bucket_id = 'vehicle-photos'", { rows: 0 });
add("B cannot delete A's photo", "ownerB", "delete from storage.objects where bucket_id = 'vehicle-photos' and name like ':A/%'", { rows: 0 });
add("B cannot rename A's photo into its folder", "ownerB", "update storage.objects set name = ':B/:carA/front.jpg' where bucket_id = 'vehicle-photos' and name like ':A/%'", { rows: 0 });
add("A points the vehicle at its photo", "ownerA", "select public.set_vehicle_photo(':carA', ':A/:carA/front.jpg')", { rows: 1 });
add("the vehicle keeps the photo", "admin", "select 1 from public.vehicles where id = ':carA' and photo_path = ':A/:carA/front.jpg'", { rows: 1 });
add("A cannot point its vehicle at B's folder", "ownerA", "select public.set_vehicle_photo(':carA', ':B/:carA/front.jpg')", { error: "does not belong" });
add("B cannot set A's vehicle photo", "ownerB", "select public.set_vehicle_photo(':carA', null)", { error: "not found" });
add("a technician cannot set a vehicle photo", "techA", "select public.set_vehicle_photo(':carA', null)", { error: "Only an owner" });
add("A clears the photo", "ownerA", "select public.set_vehicle_photo(':carA', null)", { rows: 1 });
add("the technician cannot delete A's photo", "techA", "delete from storage.objects where bucket_id = 'vehicle-photos' and name like ':A/%'", { rows: 0 });
add("A can delete its own photo", "ownerA", "delete from storage.objects where bucket_id = 'vehicle-photos' and name = ':A/:carA/front.jpg'", { rows: 1 });

// Digital inspection: templates (owner), filling it in (desk, or the technician on the order), photos in a
// private bucket per shop and order, the customer's read-only copy, and the lock once the order is closed.
const multiA = "(select id from public.inspection_templates where shop_id = ':A' and name = 'Multi-point inspection')";
add("every shop starts with the multi-point template", "admin", "select shop_id from public.inspection_templates where name = 'Multi-point inspection' and shop_id in (':A', ':B')", { rows: 2 });
add("it has the seven sections", "admin", "select 1 from public.inspection_templates where shop_id = ':A' and jsonb_array_length(sections) = 7", { rows: 1 });
add("A saves a quick template", "ownerA", `select public.save_inspection_template(null, 'Quick check', '[{"name": "Tires", "items": ["Tread depth"]}]')`, { rows: 1, save: "tmplQuick" });
add("a writer cannot change templates", "writer", `select public.save_inspection_template(null, 'x', '[{"name": "x", "items": ["x"]}]')`, { error: "Only an owner" });
add("a technician cannot change templates", "techA", `select public.save_inspection_template(null, 'x', '[{"name": "x", "items": ["x"]}]')`, { error: "Only an owner" });
add("a template needs sections", "ownerA", "select public.save_inspection_template(null, 'Empty', '[]')", { error: "between 1 and 20" });
add("a section needs items", "ownerA", `select public.save_inspection_template(null, 'Bad', '[{"name": "Tires", "items": []}]')`, { error: "between 1 and 40" });
add("B cannot change A's template", "ownerB", `select public.save_inspection_template(':tmplQuick', 'Taken', '[{"name": "x", "items": ["x"]}]')`, { error: "not found" });
add("B cannot remove A's template", "ownerB", "select public.remove_inspection_template(':tmplQuick')", { error: "not found" });
add("a signed-out visitor cannot save a template", "anon", `select public.save_inspection_template(null, 'x', '[{"name": "x", "items": ["x"]}]')`, { error: denied });
add("A removes its quick template", "ownerA", "select public.remove_inspection_template(':tmplQuick')", { rows: 1 });
add("the technician starts an inspection on their order", "techA", `select public.start_inspection(':orderA', ${multiA})`, { rows: 1, save: "inspA" });
add("an order has one inspection", "techA", `select public.start_inspection(':orderA', ${multiA})`, { error: "already has" });
add("the technician cannot inspect someone else's order", "techA", `select public.start_inspection(':extraOrder', ${multiA})`, { error: "not found" });
add("B cannot start one on A's order", "ownerB", `select public.start_inspection(':orderA', (select id from public.inspection_templates where shop_id = ':B' limit 1))`, { error: "not found" });
add("B cannot use A's template", "ownerB", `select public.start_inspection(':orderB', ${multiA})`, { error: "template was not found" });
add("a signed-out visitor cannot start one", "anon", `select public.start_inspection(':orderA', ${multiA})`, { error: denied });
add("the items come from the template", "admin", "select id from public.inspection_items where inspection_id = ':inspA' and shop_id = ':A'", { rows: 29 });
add("the technician finds an item", "techA", "select id from public.inspection_items where inspection_id = ':inspA' and name = 'Front pads'", { rows: 1, save: "itemA" });
add("the technician marks it Needs work", "techA", "select public.set_inspection_item(':itemA', 'needs_work', 'Under 3 mm')", { rows: 1 });
add("the writer can add to the note", "writer", "select public.set_inspection_item(':itemA', 'needs_work', 'Under 3 mm, front left worse')", { rows: 1 });
add("only the three answers are allowed", "techA", "select public.set_inspection_item(':itemA', 'bad', '')", { error: "invalid input value" });
add("B cannot mark A's item", "ownerB", "select public.set_inspection_item(':itemA', 'good', '')", { error: "not found" });
add("a stranger cannot mark A's item", "outsider", "select public.set_inspection_item(':itemA', 'good', '')", { error: "not found" });
add("a signed-out visitor cannot mark an item", "anon", "select public.set_inspection_item(':itemA', 'good', '')", { error: denied });
add("the technician cannot write items directly", "techA", "update public.inspection_items set status = 'good' where id = ':itemA'", { error: denied });
add("the item kept the technician's answer", "admin", "select 1 from public.inspection_items where id = ':itemA' and status = 'needs_work' and note = 'Under 3 mm, front left worse'", { rows: 1 });
add("the technician sees the inspection", "techA", "select id from public.inspection_items where inspection_id = ':inspA'", { rows: 29 });
for (const table of ["inspection_templates", "inspections", "inspection_items"]) {
  add(`A sees its own ${table}`, "ownerA", `select 1 where exists (select 1 from public.${table})`, { rows: 1 });
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot insert into B's ${table}`, "ownerA", `insert into public.${table} (shop_id) values (':B')`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot update B's ${table}`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':B'`, { error: denied });
  add(`A cannot delete B's ${table}`, "ownerA", `delete from public.${table} where shop_id = ':B'`, { error: denied });
  add(`A cannot delete its own ${table}`, "ownerA", `delete from public.${table} where shop_id = ':A'`, { error: denied });
}
add("the technician uploads a photo to their order", "techA", "insert into storage.objects (bucket_id, name, owner) values ('inspection-photos', ':A/:orderA/pads.jpg', auth.uid()) returning id", { rows: 1 });
add("the technician cannot upload to another order", "techA", "insert into storage.objects (bucket_id, name, owner) values ('inspection-photos', ':A/:extraOrder/x.jpg', auth.uid())", { error: denied });
add("B cannot upload into A's folder", "ownerB", "insert into storage.objects (bucket_id, name, owner) values ('inspection-photos', ':A/:orderA/b.jpg', auth.uid())", { error: denied });
add("B cannot file A's order under its own folder", "ownerB", "insert into storage.objects (bucket_id, name, owner) values ('inspection-photos', ':B/:orderA/b.jpg', auth.uid())", { error: denied });
add("a loose path is refused", "ownerA", "insert into storage.objects (bucket_id, name, owner) values ('inspection-photos', 'loose.jpg', auth.uid())", { error: denied });
add("the photo is put on the item", "techA", "select public.set_inspection_photos(':itemA', array[':A/:orderA/pads.jpg'])", { rows: 1 });
add("no more than 3 photos", "techA", "select public.set_inspection_photos(':itemA', array[':A/:orderA/1.jpg', ':A/:orderA/2.jpg', ':A/:orderA/3.jpg', ':A/:orderA/4.jpg'])", { error: "Up to 3" });
add("a photo from another order is refused", "techA", "select public.set_inspection_photos(':itemA', array[':A/:extraOrder/x.jpg'])", { error: "does not belong" });
add("a photo from another shop is refused", "ownerA", "select public.set_inspection_photos(':itemA', array[':B/:orderA/x.jpg'])", { error: "does not belong" });
add("the writer sees the photo", "writer", "select id from storage.objects where bucket_id = 'inspection-photos' and name like ':A/%'", { rows: 1 });
add("B cannot see A's inspection photos", "ownerB", "select id from storage.objects where bucket_id = 'inspection-photos' and name like ':A/%'", { rows: 0 });
add("a stranger cannot see inspection photos", "outsider", "select id from storage.objects where bucket_id = 'inspection-photos'", { rows: 0 });
add("B cannot delete A's inspection photo", "ownerB", "delete from storage.objects where bucket_id = 'inspection-photos' and name like ':A/%'", { rows: 0 });
add("B cannot rename A's photo into its folder", "ownerB", "update storage.objects set name = ':B/:orderB/x.jpg' where bucket_id = 'inspection-photos' and name like ':A/%'", { rows: 0 });
add("the desk adds the item to the estimate", "writer", "select public.add_job(':orderA', 'Front pads', 'Under 3 mm, front left worse')", { rows: 1, save: "jobInsp" });
add("and links the job to the item", "writer", "select public.link_inspection_job(':itemA', ':jobInsp')", { rows: 1 });
add("a technician cannot link jobs", "techA", "select public.link_inspection_job(':itemA', ':jobInsp')", { error: "Only an owner" });
add("B cannot link A's item", "ownerB", "select public.link_inspection_job(':itemA', ':jobCee')", { error: "not found" });
add("an item cannot point at another shop's job", "ownerA", "select public.link_inspection_job(':itemA', ':jobCee')", { error: "not on this order" });
add("the desk makes a customer link", "writer", "select public.create_approval_link(':orderA')", { rows: 1, save: "linkInsp" });
add("the customer sees the checked item", "anon", "select 1 where jsonb_array_length(public.customer_inspection(':linkInsp')->'items') = 1", { rows: 1 });
add("with its answer, note and photo count", "anon", "select 1 where public.customer_inspection(':linkInsp')->'items'->0 @> '{\"name\": \"Front pads\", \"status\": \"needs_work\", \"note\": \"Under 3 mm, front left worse\", \"photos\": 1}'", { rows: 1 });
add("next to the estimate job it became", "anon", "select 1 where public.customer_inspection(':linkInsp')->'items'->0->>'jobId' = ':jobInsp'", { rows: 1 });
add("the customer's copy has no shop id, paths or money", "anon", "select 1 where public.customer_inspection(':linkInsp')::text !~* '(:A|cost|price|amount|total|inspection-photos|pads\\.jpg|shop)'", { rows: 1 });
add("a wrong link sees no inspection", "anon", `select 1 where public.customer_inspection('${nil}') is null`, { rows: 1 });
add("a link to an order without one sees nothing", "anon", "select 1 where public.customer_inspection(':linkBee') is null", { rows: 1 });
add("the writer inspects the second order", "writer", `select public.start_inspection(':extraOrder', ${multiA})`, { rows: 1, save: "inspX" });
add("the second order is closed", "writer", "select public.move_order(':extraOrder', 'closed')", { rows: 1 });
add("a closed order's inspection cannot change", "writer", "select public.set_inspection_item((select id from public.inspection_items where inspection_id = ':inspX' limit 1), 'good', '')", { error: "closed" });
add("not even directly in the database", "admin", "update public.inspection_items set note = 'x' where inspection_id = ':inspX'", { error: "cannot change" });
add("no photos on a closed order", "writer", "insert into storage.objects (bucket_id, name, owner) values ('inspection-photos', ':A/:extraOrder/late.jpg', auth.uid())", { error: denied });
add("no new inspection on a closed order", "ownerA", `select public.start_inspection(':extraOrder', ${multiA})`, { error: "closed" });
add("the technician deletes their photo", "techA", "delete from storage.objects where bucket_id = 'inspection-photos' and name = ':A/:orderA/pads.jpg'", { rows: 1 });

// Customer booking page: settings (owner), the public functions (anon), requests landing only in their shop,
// free slots never overlapping appointments, rate limits, and the desk's answers.
const hours = `{"0": [480, 1020], "1": [480, 1020], "2": [480, 1020], "3": [480, 1020], "4": [480, 1020], "5": [480, 1020], "6": [480, 1020]}`;
const services = `[{"name": "Oil change", "minutes": 60, "priceCents": 4999}, {"name": "Brake check", "minutes": 60}]`;
const key = (c: string) => c.repeat(64);
const slotsA = "public.booking_slots('rls-shop-a', 0, ':day'::date)";
const ask = (time: string, name: string, phone: string, k = "a") => `select public.request_booking('rls-shop-a', 0, ':day'::date, '${time}', '${name}', '${phone}', 2017, 'Honda', 'Civic', 'Squeal when braking', '${key(k)}')`;
add("every shop has booking settings, switched off", "admin", "select shop_id from public.booking_settings where shop_id in (':A', ':B') and not enabled", { rows: 2 });
add("A's web address", "admin", "select slug from public.booking_settings where shop_id = ':A'", { rows: 1, save: "slugA" });
add("the day after tomorrow on A's clock", "admin", "select ((now() at time zone timezone)::date + 2)::text from public.shops where id = ':A'", { rows: 1, save: "day" });
add("a page that is off shows nothing", "anon", "select 1 where public.booking_page(':slugA') is null", { rows: 1 });
add("a writer cannot change online booking", "writer", `select public.save_booking_settings(true, 'x-shop', '${hours}', '${services}', false, true, true, 0, 30, 1)`, { error: "Only an owner" });
add("a technician cannot change online booking", "techA", `select public.save_booking_settings(true, 'x-shop', '${hours}', '${services}', false, true, true, 0, 30, 1)`, { error: "Only an owner" });
add("a signed-out visitor cannot change online booking", "anon", `select public.save_booking_settings(true, 'x-shop', '${hours}', '${services}', false, true, true, 0, 30, 1)`, { error: denied });
add("A turns its page on", "ownerA", `select public.save_booking_settings(true, 'rls-shop-a', '${hours}', '${services}', false, false, false, 0, 30, 1)`, { rows: 1 });
add("B cannot take A's web address", "ownerB", `select public.save_booking_settings(true, 'rls-shop-a', '${hours}', '${services}', false, true, true, 0, 30, 1)`, { error: "taken" });
add("B turns its own page on", "ownerB", `select public.save_booking_settings(true, 'rls-shop-b', '${hours}', '${services}', true, true, true, 0, 30, 1)`, { rows: 1 });
add("a web address must be plain", "ownerA", `select public.save_booking_settings(true, 'A B', '${hours}', '${services}', false, true, true, 0, 30, 1)`, { error: "lowercase" });
add("opening hours must make sense", "ownerA", `select public.save_booking_settings(true, 'rls-shop-a', '{"1": [900, 600]}', '${services}', false, true, true, 0, 30, 1)`, { error: "opening hours" });
add("the page shows the shop's name", "anon", "select 1 where public.booking_page('rls-shop-a')->>'name' = 'Test Shop A'", { rows: 1 });
add("and hides what the owner chose to hide", "anon", "select 1 where public.booking_page('rls-shop-a')->>'phone' is null and public.booking_page('rls-shop-a')->>'address' is null and not (public.booking_page('rls-shop-a')->'services'->0 ? 'priceCents')", { rows: 1 });
add("it reveals no shop id or settings", "anon", "select 1 where public.booking_page('rls-shop-a')::text !~* '(:A|capacity|notice|slug|timezone|shop_id)'", { rows: 1 });
add("B chose to show prices", "anon", "select 1 where (public.booking_page('rls-shop-b')->'services'->0->>'priceCents')::int = 4999", { rows: 1 });
add("an unknown address shows nothing", "anon", "select 1 where public.booking_page('no-such-shop') is null", { rows: 1 });
add("free times are offered", "anon", `select 1 where ${slotsA} ? '09:00'`, { rows: 1 });
add("A books a car in at 9", "ownerA", "select public.book_appointment(':carA', 'Brake noise', ':day 09:00', 60, null)", { rows: 1 });
add("times overlapping it are gone, the ones beside it stay", "anon", `select 1 where not (${slotsA} ?| array['08:30', '09:00', '09:30']) and ${slotsA} ? '08:00' and ${slotsA} ? '10:00'`, { rows: 1 });
add("B's times are not touched by A's booking", "anon", "select 1 where public.booking_slots('rls-shop-b', 0, ':day'::date) ? '09:00'", { rows: 1 });
add("a customer asks for 11:00", "anon", ask("11:00", "Rita Request", "(512) 555-0142"), { rows: 1 });
add("the request lands in A", "admin", "select 1 from public.booking_requests where name = 'Rita Request' and shop_id = ':A' and status = 'new' and phone = '(512) 555-0142'", { rows: 1 });
add("and never in B", "admin", "select 1 from public.booking_requests where shop_id = ':B'", { rows: 0 });
add("its time is no longer offered", "anon", `select 1 where not (${slotsA} ? '11:00')`, { rows: 1 });
add("nobody can take the same time", "anon", ask("11:00", "Sam Second", "(512) 555-0143", "b"), { error: "just taken" });
add("nor a time that clashes with an appointment", "anon", ask("09:00", "Sam Second", "(512) 555-0143", "b"), { error: "just taken" });
add("no offered time overlaps an appointment", "admin", `select 1 from jsonb_array_elements_text(${slotsA}) s(t) join public.appointments a on a.shop_id = ':A' and a.cancelled_at is null and a.starts_at < ((':day'::date + s.t::time) at time zone (select timezone from public.shops where id = ':A')) + interval '60 minutes' and ((':day'::date + s.t::time) at time zone (select timezone from public.shops where id = ':A')) < a.starts_at + make_interval(mins => a.minutes)`, { rows: 0 });
add("a short phone number is refused", "anon", ask("12:00", "Sam Second", "555-0143", "b"), { error: "10-digit" });
add("a one-letter name is refused", "anon", ask("12:00", "S", "(512) 555-0143", "b"), { error: "your name" });
add("a long story is refused", "anon", `select public.request_booking('rls-shop-a', 0, ':day'::date, '12:00', 'Sam Second', '(512) 555-0143', 2017, 'Honda', 'Civic', repeat('x', 501), '${key("b")}')`, { error: "under 500" });
add("an old year is refused", "anon", `select public.request_booking('rls-shop-a', 0, ':day'::date, '12:00', 'Sam Second', '(512) 555-0143', 1800, 'Honda', 'Civic', '', '${key("b")}')`, { error: "year" });
add("a made-up client key is refused", "anon", `select public.request_booking('rls-shop-a', 0, ':day'::date, '12:00', 'Sam Second', '(512) 555-0143', 2017, 'Honda', 'Civic', '', 'abc')`, { error: "reload" });
add("a page that is off takes no requests", "anon", `select public.request_booking('no-such-shop', 0, ':day'::date, '12:00', 'Sam Second', '(512) 555-0143', 2017, 'Honda', 'Civic', '', '${key("b")}')`, { error: "not available" });
add("the same customer asks again", "anon", ask("13:00", "Rita Request", "512-555-0142"), { rows: 1 });
add("a third open request from one phone is refused", "anon", ask("14:00", "Rita Request", "5125550142", "c"), { error: "Too many" });
add("one client, third phone", "anon", ask("14:00", "Third Person", "(512) 555-0144"), { rows: 1 });
add("one client, fourth phone", "anon", ask("15:00", "Fourth Person", "(512) 555-0145"), { rows: 1 });
add("one client, fifth phone", "anon", ask("16:00", "Fifth Person", "(512) 555-0146"), { rows: 1 });
add("a sixth request in an hour from one client is refused", "anon", ask("08:00", "Sixth Person", "(512) 555-0147"), { error: "Too many" });
add("a signed-out visitor cannot read booking requests", "anon", "select id from public.booking_requests", { error: denied });
add("a signed-out visitor cannot read booking settings", "anon", "select shop_id from public.booking_settings", { error: denied });
add("the writer sees A's requests", "writer", "select id from public.booking_requests", { rows: 5 });
add("the technician sees no requests", "techA", "select id from public.booking_requests", { rows: 0 });
add("B sees none of A's requests", "ownerB", "select id from public.booking_requests where shop_id = ':A'", { rows: 0 });
add("B cannot read A's booking settings", "ownerB", "select shop_id from public.booking_settings where shop_id = ':A'", { rows: 0 });
add("a stranger sees no booking settings", "outsider", "select shop_id from public.booking_settings", { rows: 0 });
add("A cannot change B's booking settings directly", "ownerA", "update public.booking_settings set enabled = false where shop_id = ':B'", { error: denied });
add("A cannot add booking settings directly", "ownerA", "insert into public.booking_settings (shop_id, slug) values (':B', 'sneaky')", { error: denied });
add("A cannot delete B's booking settings", "ownerA", "delete from public.booking_settings where shop_id = ':B'", { error: denied });
for (const table of ["booking_requests"]) {
  add(`A cannot insert into B's ${table}`, "ownerA", `insert into public.${table} (shop_id) values (':B')`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot update B's ${table}`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':B'`, { error: denied });
  add(`A cannot delete its own ${table}`, "ownerA", `delete from public.${table} where shop_id = ':A'`, { error: denied });
}
const rita = "(select id from public.booking_requests where name = 'Rita Request' and shop_id = ':A' order by starts_at limit 1)";
const ritaLater = "(select id from public.booking_requests where name = 'Rita Request' and shop_id = ':A' order by starts_at desc limit 1)";
add("a technician cannot confirm", "techA", `select public.confirm_booking(${rita}, null)`, { error: "Only an owner" });
add("B cannot confirm A's request", "ownerB", `select public.confirm_booking((select id from public.booking_requests where shop_id = ':A' limit 1), null)`, { error: "not found" });
add("a signed-out visitor cannot confirm", "anon", `select public.confirm_booking('${nil}', null)`, { error: denied });
add("the writer confirms Rita", "writer", `select public.confirm_booking(${rita}, null)`, { rows: 1 });
add("it made one customer with her phone", "admin", "select id from public.customers where shop_id = ':A' and phone = '(512) 555-0142' and name = 'Rita Request' and contact = 'Text'", { rows: 1 });
add("one car on her file", "admin", "select v.id from public.vehicles v join public.vehicle_ownership o on o.vehicle_id = v.id and o.ended_on is null join public.customers c on c.id = o.customer_id where c.phone = '(512) 555-0142' and v.shop_id = ':A' and v.make = 'Honda' and v.model = 'Civic' and v.year = 2017", { rows: 1 });
add("and a confirmed appointment at 11", "admin", `select 1 from public.appointments a join public.booking_requests r on r.appointment_id = a.id where r.id = ${rita} and a.confirmed and a.minutes = 60 and a.reason like 'Oil change: Squeal%'`, { rows: 1 });
add("it cannot be confirmed twice", "writer", `select public.confirm_booking(${rita}, null)`, { error: "already answered" });
add("the writer offers Rita another time", "writer", `select public.suggest_booking_time(${ritaLater}, ':day 15:30')`, { rows: 1 });
add("the offered time is held", "anon", `select 1 where not (${slotsA} ? '15:30')`, { rows: 1 });
add("confirming books the offered time", "writer", `select public.confirm_booking(${ritaLater}, null)`, { rows: 1 });
add("still one Rita", "admin", "select id from public.customers where shop_id = ':A' and phone = '(512) 555-0142'", { rows: 1 });
add("still one Civic", "admin", "select v.id from public.vehicles v join public.vehicle_ownership o on o.vehicle_id = v.id join public.customers c on c.id = o.customer_id where c.phone = '(512) 555-0142' and v.shop_id = ':A'", { rows: 1 });
add("the second visit is at the offered time", "admin", `select 1 from public.appointments a join public.booking_requests r on r.appointment_id = a.id where r.id = ${ritaLater} and a.starts_at = r.suggested_at`, { rows: 1 });
add("the writer declines one", "writer", "select public.decline_booking((select id from public.booking_requests where name = 'Third Person'))", { rows: 1 });
add("a declined request cannot be declined again", "writer", "select public.decline_booking((select id from public.booking_requests where name = 'Third Person'))", { error: "already answered" });
add("a declined time is offered again", "anon", `select 1 where ${slotsA} ? '14:00'`, { rows: 1 });
add("still no offered time overlaps an appointment", "admin", `select 1 from jsonb_array_elements_text(${slotsA}) s(t) join public.appointments a on a.shop_id = ':A' and a.cancelled_at is null and a.starts_at < ((':day'::date + s.t::time) at time zone (select timezone from public.shops where id = ':A')) + interval '60 minutes' and ((':day'::date + s.t::time) at time zone (select timezone from public.shops where id = ':A')) < a.starts_at + make_interval(mins => a.minutes)`, { rows: 0 });
add("with two cars at once, 9:00 opens up again", "ownerA", `select public.save_booking_settings(true, 'rls-shop-a', '${hours}', '${services}', false, false, false, 0, 30, 2)`, { rows: 1 });
add("9:00 is offered for the second bay", "anon", `select 1 where ${slotsA} ? '09:00'`, { rows: 1 });
add("but never a third car at once", "admin", `select 1 from jsonb_array_elements_text(${slotsA}) s(t) where (select count(*) from public.appointments a where a.shop_id = ':A' and a.cancelled_at is null and a.starts_at < ((':day'::date + s.t::time) at time zone (select timezone from public.shops where id = ':A')) + interval '60 minutes' and ((':day'::date + s.t::time) at time zone (select timezone from public.shops where id = ':A')) < a.starts_at + make_interval(mins => a.minutes)) >= 2`, { rows: 0 });

// Missed charges: logged time, suggestions added as draft lines (never a made-up price), dismissals, and the owner's figure.
add("the technician logs time on their order", "techA", "select public.log_hours(':orderA', 150, 'Front brakes')", { rows: 1 });
add("the entry reads as hours for the technician", "techA", "select 1 from public.my_work_log(':orderA') where kind = 'hours' and body = '1.5 h: Front brakes'", { rows: 1 });
add("time must be a sensible number", "techA", "select public.log_hours(':orderA', 0, '')", { error: "Enter the time" });
add("B cannot log time on A's order", "ownerB", "select public.log_hours(':orderA', 100, '')", { error: "not found" });
add("a signed-out visitor cannot log time", "anon", "select public.log_hours(':orderA', 100, '')", { error: denied });
add("a suggested fee goes on the waiting job at $0", "writer", "select public.add_missed_charge(':orderA', ':jobPending', 'fee', 'Shop supplies', 100, 'brakes', 'usual_line', null)", { rows: 1 });
add("it is a draft line with no price", "admin", "select 1 from public.line_items where job_id = ':jobPending' and description = 'Shop supplies' and unit_price_cents = 0 and unit_cost_cents = 0", { rows: 1 });
add("on an answered job it becomes a new job that needs approval", "writer", "select public.add_missed_charge(':orderA', ':jobMain', 'fee', 'Disposal fee', 100, 'brakes', 'usual_line', null)", { rows: 1 });
add("the new job waits for an answer", "admin", "select 1 from public.jobs j join public.line_items l on l.job_id = j.id where j.order_id = ':orderA' and j.title = 'Disposal fee' and j.approval = 'pending' and l.unit_price_cents = 0", { rows: 1 });
add("logged hours are billed at the shop's own labor rate", "writer", "select public.add_missed_charge(':orderA', ':jobPending', 'fee', 'Labor', 150, 'brakes', 'hours', null)", { rows: 1 });
add("as labor, at the rate from Settings", "admin", "select 1 from public.line_items l join public.shops s on s.id = l.shop_id where l.job_id = ':jobPending' and l.kind = 'labor' and l.description = 'Labor' and l.qty_hundredths = 150 and l.unit_price_cents = s.labor_rate_cents", { rows: 1 });
add("the technician takes another part", "techA", "select public.log_part(':orderA', ':partA', 1)", { rows: 1, save: "stockEntry" });
add("an unbilled stock part is added at the shelf price", "writer", "select public.add_missed_charge(':orderA', ':jobPending', 'fee', 'anything', 100, 'brakes', 'stock_part', ':stockEntry')", { rows: 1 });
add("with the part's own name, cost and price", "admin", "select 1 from public.line_items l join public.work_log w on w.billed_line_id = l.id where w.id = ':stockEntry' and l.kind = 'part' and l.unit_cost_cents = 400 and l.unit_price_cents = 900", { rows: 1 });
add("a part is added only once", "writer", "select public.add_missed_charge(':orderA', ':jobPending', 'part', 'x', 100, 'brakes', 'stock_part', ':stockEntry')", { error: "already handled" });
add("the technician marks another item Needs work", "techA", "select public.set_inspection_item((select id from public.inspection_items where inspection_id = ':inspA' and name = 'Rear pads or shoes'), 'needs_work', 'Worn')", { rows: 1 });
add("an open finding becomes a job", "writer", "select public.add_missed_charge(':orderA', null, 'labor', 'x', 100, 'brakes', 'inspection', (select id from public.inspection_items where inspection_id = ':inspA' and name = 'Rear pads or shoes'))", { rows: 1 });
add("and the item now points at it", "admin", "select 1 from public.inspection_items ii join public.jobs j on j.id = ii.job_id where ii.name = 'Rear pads or shoes' and ii.inspection_id = ':inspA' and j.title = 'Rear pads or shoes' and j.approval = 'pending'", { rows: 1 });
add("a finding is added only once", "writer", "select public.add_missed_charge(':orderA', null, 'labor', 'x', 100, 'brakes', 'inspection', (select id from public.inspection_items where inspection_id = ':inspA' and name = 'Rear pads or shoes'))", { error: "already on the estimate" });
add("an unknown rule is refused", "writer", "select public.add_missed_charge(':orderA', ':jobPending', 'fee', 'x', 100, 'brakes', 'guess', null)", { error: "not found" });
add("a technician cannot add suggestions", "techA", "select public.add_missed_charge(':orderA', ':jobPending', 'fee', 'x', 100, 'brakes', 'usual_line', null)", { error: "Only an owner" });
add("B cannot add charges to A's order", "ownerB", "select public.add_missed_charge(':orderA', ':jobPending', 'fee', 'x', 100, 'brakes', 'usual_line', null)", { error: "not found" });
add("a signed-out visitor cannot add charges", "anon", "select public.add_missed_charge(':orderA', ':jobPending', 'fee', 'x', 100, 'brakes', 'usual_line', null)", { error: denied });
add("the writer dismisses one", "writer", "select public.dismiss_missed_charge(':orderA', 'brakes', 'usual_line', 'Brake cleaner', null)", { rows: 1 });
add("the dismissal is kept for brake jobs", "admin", "select 1 from public.charge_log where shop_id = ':A' and job_type = 'brakes' and rule = 'usual_line' and description = 'Brake cleaner' and outcome = 'dismissed'", { rows: 1 });
add("a technician cannot dismiss", "techA", "select public.dismiss_missed_charge(':orderA', 'brakes', 'usual_line', 'x', null)", { error: "Only an owner" });
add("B cannot dismiss on A's order", "ownerB", "select public.dismiss_missed_charge(':orderA', 'brakes', 'usual_line', 'x', null)", { error: "not found" });
add("a signed-out visitor cannot dismiss", "anon", "select public.dismiss_missed_charge(':orderA', 'brakes', 'usual_line', 'x', null)", { error: denied });
for (const table of ["charge_log"]) {
  add(`A sees its own ${table}`, "ownerA", `select 1 where exists (select 1 from public.${table})`, { rows: 1 });
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`the technician reads no ${table}`, "techA", `select id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot insert into B's ${table}`, "ownerA", `insert into public.${table} (shop_id) values (':B')`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot update B's ${table}`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':B'`, { error: denied });
  add(`A cannot delete its own ${table}`, "ownerA", `delete from public.${table} where shop_id = ':A'`, { error: denied });
}
add("the waiting job is approved", "writer", "select public.decide_job(':jobPending', 'approved')", { rows: 1 });
add("and invoiced", "writer", "select public.send_invoice(':orderA')", { rows: 1 });
add("the owner sees what the suggestions brought in", "ownerA", "select 1 where public.missed_money(current_date - 1, current_date + 1) >= 900", { rows: 1 });
add("B's figure does not include A's", "ownerB", "select 1 where public.missed_money(current_date - 1, current_date + 1) = 0", { rows: 1 });
add("a writer cannot see the figure", "writer", "select public.missed_money(current_date - 1, current_date + 1)", { error: "Only an owner" });
add("a signed-out visitor cannot see the figure", "anon", "select public.missed_money(current_date - 1, current_date + 1)", { error: denied });

// Service reminders: intervals (owner), "Reminded on" marks (desk), the service message.
add("every shop starts with nine service intervals", "admin", "select id from public.service_intervals where shop_id in (':A', ':B')", { rows: 18 });
add("A changes its intervals", "ownerA", `select public.save_service_intervals('[{"name": "Oil change", "match": "oil", "months": 4, "miles": 4000}, {"name": "Brake fluid", "match": "brake fluid", "months": 24, "miles": null}]')`, { rows: 1 });
add("A now has two", "admin", "select id from public.service_intervals where shop_id = ':A'", { rows: 2 });
add("B kept its nine", "admin", "select id from public.service_intervals where shop_id = ':B'", { rows: 9 });
add("an interval needs months or miles", "ownerA", `select public.save_service_intervals('[{"name": "Wash", "match": "wash", "months": null, "miles": null}]')`, { error: "months or miles" });
add("a writer cannot change intervals", "writer", "select public.save_service_intervals('[]')", { error: "Only an owner" });
add("a technician cannot change intervals", "techA", "select public.save_service_intervals('[]')", { error: "Only an owner" });
add("a signed-out visitor cannot change intervals", "anon", "select public.save_service_intervals('[]')", { error: denied });
add("the technician reads no intervals", "techA", "select id from public.service_intervals", { rows: 0 });
add("the writer marks a reminder", "writer", "select public.mark_reminded(':carA', 'Oil change', current_date + 10)", { rows: 1 });
add("it is kept with the date", "admin", `select 1 from public.service_reminders where vehicle_id = ':carA' and service = 'Oil change' and reminded_on is not null and shop_id = ':A'`, { rows: 1 });
add("a technician cannot mark reminders", "techA", "select public.mark_reminded(':carA', 'Oil change', current_date)", { error: "Only an owner" });
add("B cannot mark A's car", "ownerB", "select public.mark_reminded(':carA', 'Oil change', current_date)", { error: "not found" });
add("a signed-out visitor cannot mark reminders", "anon", "select public.mark_reminded(':carA', 'Oil change', current_date)", { error: denied });
add("the owner saves a service-due message", "ownerA", "select public.save_message_template('service', 'Hi {first name}, your {car} is due for {service}.')", { rows: 1 });
for (const table of ["service_intervals", "service_reminders"]) {
  add(`A sees its own ${table}`, "ownerA", `select 1 where exists (select 1 from public.${table})`, { rows: 1 });
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`a stranger sees no ${table}`, "outsider", `select id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot insert into B's ${table}`, "ownerA", `insert into public.${table} (shop_id) values (':B')`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot update B's ${table}`, "ownerA", `update public.${table} set shop_id = ':A' where shop_id = ':B'`, { error: denied });
  add(`A cannot delete B's ${table}`, "ownerA", `delete from public.${table} where shop_id = ':B'`, { error: denied });
  add(`A cannot delete its own ${table}`, "ownerA", `delete from public.${table} where shop_id = ':A'`, { error: denied });
}

// The customer's car file on their link.
add("the customer sees their car", "anon", "select 1 where public.customer_car(':linkInsp')->'vehicle'->>'make' is not null", { rows: 1 });
add("with only their own visits on this car", "admin", `select 1 where jsonb_array_length(public.customer_car(':linkInsp')->'visits') = (select count(*) from public.repair_orders r join public.repair_orders o on o.id = ':orderA' where r.vehicle_id = o.vehicle_id and r.customer_id = o.customer_id) and jsonb_array_length(public.customer_car(':linkInsp')->'visits') > 0`, { rows: 1 });
add("only approved work is listed", "admin", `select 1 from jsonb_array_elements(public.customer_car(':linkInsp')->'visits') v, jsonb_array_elements(v->'work') w where w->>'title' in (select title from public.jobs where order_id = ':orderA' and approval <> 'approved' and title not in (select title from public.jobs where order_id = ':orderA' and approval = 'approved'))`, { rows: 0 });
add("the car file has no money, notes or ids", "anon", "select 1 where public.customer_car(':linkInsp')::text !~* '(price|cost|amount|total|internal|hold|:A|:custA|:carA|email|tax)'", { rows: 1 });
add("it carries the shop's intervals for what is due next", "anon", "select 1 where jsonb_array_length(public.customer_car(':linkInsp')->'intervals') = 2", { rows: 1 });
add("and the booking page, which is on", "anon", "select 1 where public.customer_car(':linkInsp')->>'bookSlug' = 'rls-shop-a'", { rows: 1 });
add("a wrong link shows no car", "anon", `select 1 where public.customer_car('${nil}') is null`, { rows: 1 });
add("another shop's link shows only its own car", "anon", "select 1 where public.customer_car(':linkBee')::text !~ ':A'", { rows: 1 });

// "What does this mean?": owner switch, title and note only, the cache, and the limits.
const hashA = "a".repeat(64);
add("every shop has the explainer switch, on", "admin", "select shop_id from public.ai_settings where shop_id in (':A', ':B') and explainer", { rows: 2 });
add("the link may show the button", "anon", "select 1 where public.customer_explainer_on(':linkInsp')", { rows: 1 });
add("a writer cannot switch it", "writer", "select public.set_explainer(false)", { error: "Only an owner" });
add("a signed-out visitor cannot switch it", "anon", "select public.set_explainer(false)", { error: denied });
add("the owner switches it off", "ownerA", "select public.set_explainer(false)", { rows: 1 });
add("then the link shows no button", "anon", "select 1 where not public.customer_explainer_on(':linkInsp')", { rows: 1 });
add("and the server gets nothing to explain", "anon", "select 1 where public.customer_explain(':linkInsp', ':jobInsp', null)->>'enabled' = 'false' and public.customer_explain(':linkInsp', ':jobInsp', null) ->> 'title' is null", { rows: 1 });
add("B's switch is untouched", "anon", "select 1 where public.customer_explainer_on(':linkBee')", { rows: 1 });
add("the owner switches it back on", "ownerA", "select public.set_explainer(true)", { rows: 1 });
add("only the job title and note come back", "anon", "select 1 where (select array_agg(k order by k) from jsonb_object_keys(public.customer_explain(':linkInsp', ':jobInsp', null)) k) = array['enabled', 'note', 'title']", { rows: 1 });
add("nothing about the shop or customer", "anon", "select 1 where public.customer_explain(':linkInsp', ':jobInsp', null)::text !~* '(:A|:custA|:carA|price|cost|phone|plate)'", { rows: 1 });
add("a job on another order gets nothing", "anon", "select 1 where public.customer_explain(':linkInsp', ':jobCee', null) is null", { rows: 1 });
add("a wrong link gets nothing", "anon", `select 1 where public.customer_explain('${nil}', ':jobInsp', null) is null`, { rows: 1 });
add("a new answer may be written, and counts", "anon", `select 1 where public.customer_explain(':linkInsp', ':jobInsp', '${hashA}')->>'allowed' = 'true'`, { rows: 1 });
add("nine more", "anon", `select g from generate_series(1, 9) g where (public.customer_explain(':linkInsp', ':jobInsp', '${hashA}') || jsonb_build_object('n', g))->>'allowed' = 'true'`, { rows: 9 });
add("the eleventh in a day is refused", "anon", `select 1 where public.customer_explain(':linkInsp', ':jobInsp', '${hashA}')->>'allowed' = 'false'`, { rows: 1 });
add("ten requests were counted for this link", "admin", "select id from public.explain_requests where shop_id = ':A'", { rows: 10 });
add("the server keeps an answer", "admin", `insert into public.explanations (shop_id, job_id, source_hash, body, urgency, model) values (':A', ':jobInsp', '${"b".repeat(64)}', 'Brake pads press on the discs to stop the car.', 'now', 'test')`, { rows: 1 });
add("a kept answer comes back without counting", "anon", `select 1 where public.customer_explain(':linkInsp', ':jobInsp', '${"b".repeat(64)}')->'cached'->>'urgency' = 'now'`, { rows: 1 });
add("an answer cannot point at another shop's job", "admin", `insert into public.explanations (shop_id, job_id, source_hash, body, urgency, model) values (':A', ':jobCee', '${"c".repeat(64)}', 'x', 'now', 'test')`, { error: "foreign key" });
add("a signed-out visitor cannot write answers", "anon", `insert into public.explanations (shop_id, job_id, source_hash, body, urgency, model) values (':A', ':jobInsp', '${"d".repeat(64)}', 'x', 'now', 'x')`, { error: denied });
add("the writer cannot see the request counts", "writer", "select id from public.explain_requests", { rows: 0 });
for (const table of ["explanations", "explain_requests"]) {
  add(`A cannot read B's ${table}`, "ownerA", `select id from public.${table} where shop_id = ':B'`, { rows: 0 });
  add(`B cannot read A's ${table}`, "ownerB", `select id from public.${table} where shop_id = ':A'`, { rows: 0 });
  add(`the technician reads no ${table}`, "techA", `select id from public.${table}`, { rows: 0 });
  add(`a signed-out visitor cannot read ${table}`, "anon", `select id from public.${table}`, { error: denied });
  add(`A cannot insert into its own ${table} directly`, "ownerA", `insert into public.${table} (shop_id) values (':A')`, { error: denied });
  add(`A cannot delete its own ${table}`, "ownerA", `delete from public.${table} where shop_id = ':A'`, { error: denied });
}
add("A cannot change B's explainer switch directly", "ownerA", "update public.ai_settings set explainer = false where shop_id = ':B'", { error: denied });
add("a stranger sees no explainer switch", "outsider", "select shop_id from public.ai_settings", { rows: 0 });

// Every table in the database, which the last test checks against the real list.
const allTables = ["ai_settings", "appointments", "approval_links", "booking_requests", "booking_settings", "charge_log", "customers", "explain_requests", "explanations", "inspection_items", "inspection_templates", "inspections", "invites", "invoice_lines", "invoices", "jobs", "line_items", "memberships", "message_templates", "order_events", "parts", "payments", "repair_orders", "service_intervals", "service_reminders", "shops", "stock_moves", "vehicle_ownership", "vehicles", "work_log"];
for (const table of allTables) add(`a signed-out visitor cannot read ${table} at all`, "anon", `select 1 from public.${table} limit 1`, { error: denied });
add("an owner removes the technician", "ownerA", `delete from public.memberships where user_id = '${users.techA}'`, { rows: 1 });
add("their orders become unassigned", "admin", "select 1 from public.repair_orders where id = ':orderA' and tech_id is null and shop_id = ':A'", { rows: 1 });

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
const script = `
do $test$
declare
  item jsonb;
  results jsonb := '[]';
  vars jsonb := '{}';
  statement text;
  actor text;
  uid text;
  key text;
  n integer;
  captured text;
  failure text;
begin
  insert into auth.users (id, email) values
    ${Object.entries(users).map(([who, id]) => `('${id}', '${email(who)}')`).join(",\n    ")};

  for item in select * from jsonb_array_elements(${quote(JSON.stringify(cases))}::jsonb) loop
    statement := item->>'run';
    for key in select jsonb_object_keys(vars) loop
      statement := replace(statement, ':' || key, vars->>key);
    end loop;
    actor := item->>'as';
    uid := (${quote(JSON.stringify(users))}::jsonb)->>actor;
    failure := null;
    n := 0;
    begin
      if actor <> 'admin' then
        perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', case when uid is null then 'anon' else 'authenticated' end)::text, true);
        -- The Storage API sets this before a delete so its row rules decide; without it every SQL delete is refused.
        perform set_config('storage.allow_delete_query', 'true', true);
        execute format('set local role %I', case when uid is null then 'anon' else 'authenticated' end);
      end if;
      if item ? 'save' then
        execute statement into captured;
        vars := vars || jsonb_build_object(item->>'save', captured);
        n := 1;
      else
        execute statement;
        get diagnostics n = row_count;
      end if;
    exception when others then
      failure := sqlerrm;
    end;
    reset role;
    results := results || jsonb_build_object('rows', n, 'error', failure);
  end loop;

  -- Always fail, so the whole transaction is thrown away.
  raise exception 'RLS_RESULTS%RLS_END', results::text;
end
$test$;`;

let results: { rows: number; error: string | null }[] = [];

before(async () => {
  const message = await sql(script).then(
    () => assert.fail("the test transaction must not commit"),
    (error: Error) => error.message,
  );
  // The API returns the database error as a JSON string inside the response body.
  const body = JSON.parse(message.slice(message.indexOf("{"))).message as string;
  const match = /RLS_RESULTS([\s\S]*)RLS_END/.exec(body);
  assert.ok(match, body.slice(0, 500));
  results = JSON.parse(match[1]);
});

test("every public table has shop_id and row level security", async () => {
  const tables: { name: string; rls: boolean; shop_id: boolean }[] = await sql(`
    select c.relname as name, c.relrowsecurity as rls,
      exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'shop_id' and not a.attisdropped) as shop_id
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' order by 1`);
  // A new table must be added to the cases above before this list may change.
  assert.deepEqual(tables, allTables.map((name) => ({ name, rls: true, shop_id: true })));
});

cases.forEach((c, i) => {
  test(c.name, () => {
    const got = results[i];
    if (c.error) assert.match(got.error ?? "(no error)", new RegExp(c.error));
    else {
      assert.equal(got.error, null);
      assert.equal(got.rows, c.rows);
    }
  });
});

test("nothing was left in the database", async () => {
  const [left] = await sql(`select
    (select count(*)::int from auth.users where email like 'rls-%@example.invalid') as users,
    (select count(*)::int from public.shops where name like 'Test Shop %') as shops`);
  assert.deepEqual(left, { users: 0, shops: 0 });
});
