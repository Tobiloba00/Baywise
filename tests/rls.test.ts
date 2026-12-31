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
  assert.deepEqual(tables, ["appointments", "approval_links", "customers", "invites", "invoice_lines", "invoices", "jobs", "line_items", "memberships", "parts", "payments", "repair_orders", "shops", "stock_moves", "vehicle_ownership", "vehicles", "work_log"].map((name) => ({ name, rls: true, shop_id: true })));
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
