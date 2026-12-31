// Fills the demo shop with believable records so every screen has something to show.
//   npm run seed:demo     (or npm run reset:demo: the same thing, named for wiping the demo back to a fresh start)
// Safe to run again: it only touches the shop named "Demo Auto" that belongs to the demo owner, and
// refuses to run on anything else. Your own shops are never read or changed.
// Everything is made through the same database functions the app uses, then dated back so the
// reports have a month of history. Needs SUPABASE_ACCESS_TOKEN and SUPABASE_SERVICE_ROLE_KEY in .env.local.
import { randomBytes } from "node:crypto";
import { env, sql } from "./sb.mjs";

const DEMO_SHOP = "Demo Auto";
const OWNER = { email: "demo-owner@example.com", name: "Sam Whitaker" };
const STAFF = [
  { key: "marcus", name: "Marcus Reed", role: "technician" },
  { key: "dana", name: "Dana Cruz", role: "technician" },
  { key: "jordan", name: "Jordan Ellis", role: "service_writer" },
];
const password = process.env.DEMO_PASSWORD ?? `Demo-${randomBytes(4).toString("hex")}`;
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const service = env.SUPABASE_SERVICE_ROLE_KEY;
if (!service) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing from .env.local.");

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const admin = async (path, init = {}) => {
  const response = await fetch(`${url}/auth/v1/admin${path}`, { ...init, headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" } });
  const body = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, body };
};

/** Deletes every photo the demo shop uploaded: its folders in the vehicle-photos and inspection-photos buckets. */
async function removePhotos(shop) {
  for (const bucket of ["vehicle-photos", "inspection-photos"]) await removeFolder(bucket, shop);
}

async function removeFolder(bucket, shop) {
  const store = (path, body) => fetch(`${url}/storage/v1/object/${path}`, { method: body.prefixes ? "DELETE" : "POST", headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const list = async (prefix) => { const r = await store(`list/${bucket}`, { prefix, limit: 1000 }); return r.ok ? r.json() : []; };
  const files = [];
  for (const car of await list(shop)) for (const f of await list(`${shop}/${car.name}`)) files.push(`${shop}/${car.name}/${f.name}`);
  if (files.length) await store(bucket, { prefixes: files });
}

/** Finds the auth user for an email, creating it (or resetting its password) so the demo can always be opened. */
async function ensureUser(email, name) {
  const made = await admin("/users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name } }) });
  if (made.ok) return made.body.id;
  const list = await admin("/users?per_page=1000");
  const found = list.body.users?.find((u) => u.email === email);
  if (!found) throw new Error(`Could not create ${email}: ${made.status}`);
  await admin(`/users/${found.id}`, { method: "PUT", body: JSON.stringify({ password, email_confirm: true }) });
  return found.id;
}

// The shop's own wall clock, so "today" and "late" mean what they mean at the counter.
const zone = "America/Chicago";
const wall = (date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(date).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
};
const now = wall(new Date());
const shift = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const stamp = (days, minutes) => `${shift(now.day, days)} ${hhmm(minutes)}`;
// A promise that is still in the future: some hours from now, or tomorrow morning if the day is nearly over.
const later = (hours) => (now.minutes + hours * 60 <= 23 * 60 ? stamp(0, Math.ceil((now.minutes + hours * 60) / 30) * 30) : stamp(1, 8 * 60 + hours * 30));

// Lines: [kind, description, hundredths, cost cents, price cents]
const lab = (d, h, cost = 5500, price = 12500) => ["labor", d, Math.round(h * 100), cost, price];
const prt = (d, n, cost, price) => ["part", d, Math.round(n * 100), cost, price];
const fee = (d, price, cost = 0) => ["fee", d, 100, cost, price];

// wave: the invoice this job goes on (0 = first invoice, 1 = supplement). No wave = not invoiced yet.
const orders = [
  { who: ["James Kowalski", "(512) 555-0142", "Call"], car: [2019, "Honda", "CR-V", "EX", "KTR4821", 52310], concern: "A/C blows warm air since last week.", stage: "estimate", promised: stamp(1, 9 * 60),
    jobs: [{ title: "A/C not cooling: diagnosis", note: "Check pressures, leaks and the compressor clutch.", state: "pending", lines: [lab("Diagnose A/C system", 1.0, 4500)] }] },
  { who: ["Aaliyah Brooks", "(512) 555-0177", "Text"], car: [2017, "Toyota", "Camry", "SE", "LNB2290", 88740], concern: "Brakes squeal and the pedal feels soft.", stage: "approval", promised: later(3), bay: null, link: true,
    jobs: [
      { title: "Front brake pads and rotors", note: "Pads are down to 2 mm and the rotors are scored.", state: "pending", lines: [lab("Replace front pads and rotors", 2.0), prt("Ceramic brake pads, front set", 1, 5200, 9800), prt("Brake rotors, front pair", 1, 9400, 17900), fee("Shop supplies", 1500, 400)] },
      { title: "Brake fluid flush", note: "Fluid is dark and tests at 4% moisture.", state: "pending", lines: [lab("Flush and refill brake fluid", 0.8), prt("DOT 4 brake fluid", 1, 1400, 1800), prt("Rear brake hose (warranty swap)", 1, 3800, 3000)] },
    ] },
  { who: ["Robert Nguyen", "(512) 555-0120", "Call"], car: [2014, "Subaru", "Outback", "2.5i Premium", "PDW7716", 121880], concern: "Timing belt is due at 120,000 miles.", stage: "approved", promised: stamp(1, 14 * 60),
    jobs: [{ title: "Timing belt and water pump", note: "Belt, tensioner, pump and coolant.", state: "approved", lines: [lab("Replace timing belt and water pump", 4.5), prt("Timing belt kit with water pump", 1, 21000, 36900), prt("Coolant, 1 gallon", 1, 1800, 3200)] }] },
  { who: ["Emily Hartman", "(512) 555-0163", "Text"], car: [2021, "Ford", "F-150", "XLT", "RKS3340", 34120], concern: "Oil change and tire rotation. Check a ticking noise on startup.", stage: "in_progress", promised: later(1), bay: 1, tech: "marcus",
    jobs: [
      { title: "Oil change and tire rotation", note: "", state: "approved", lines: [lab("Oil change and tire rotation", 0.8), prt("Synthetic 5W-30, 5 qt", 1, 3200, 5900), prt("Oil filter", 1, 650, 1400)] },
      { title: "Cabin air filter", note: "Filter is clogged with leaves.", state: "declined", lines: [lab("Replace cabin air filter", 0.2), prt("Cabin air filter", 1, 1100, 3200)] },
    ] },
  { who: ["Carlos Mendoza", "(512) 555-0189", "Call"], car: [2016, "Chevrolet", "Silverado 1500", "LT", "TXM9051", 104560], concern: "Battery light on and the truck is slow to start.", stage: "in_progress", promised: stamp(-1, 16 * 60), bay: 2, tech: "dana",
    jobs: [{ title: "Alternator replacement", note: "Output tested at 11.2 volts.", state: "approved", lines: [lab("Replace alternator", 2.5), prt("Alternator, remanufactured", 1, 17800, 29900), prt("Serpentine belt", 1, 2200, 4400)] }] },
  { who: ["Tanya Whitfield", "(512) 555-0134", "Text"], car: [2015, "Nissan", "Altima", "S", "BJC6628", 97205], concern: "Check engine light. Code P0135.", stage: "approved", promised: stamp(-1, 17 * 60 + 30), bay: null, tech: "marcus",
    jobs: [{ title: "Oxygen sensor", note: "Upstream sensor heater circuit failed.", state: "approved", lines: [lab("Replace upstream O2 sensor", 1.2), prt("Oxygen sensor", 1, 4600, 8900)] }] },
  { who: ["Greg Sullivan", "(512) 555-0158", "Call"], car: [2018, "Ford", "Explorer", "XLT", "WHD4417", 71090], concern: "A/C stopped working. Compressor clutch does not engage.", stage: "parts", promised: stamp(1, 12 * 60), bay: 3, tech: "dana", hold: "Compressor on backorder. Supplier says Thursday morning.",
    jobs: [
      { title: "A/C diagnosis", note: "", state: "approved", wave: 0, lines: [lab("Diagnose A/C system", 1.0, 4500)] },
      { title: "Compressor and recharge", note: "Compressor failed internally.", state: "approved", lines: [lab("Replace compressor and recharge", 3.0), prt("A/C compressor", 1, 31000, 52000), prt("Refrigerant R-134a", 2, 1200, 2400)] },
    ], invoices: [{ ago: 15 }] },
  { who: ["Priya Raman", "(512) 555-0116", "Text"], car: [2020, "Hyundai", "Tucson", "SEL", "MFV1183", 46770], concern: "Coolant smell and the temperature gauge runs high.", stage: "parts", promised: stamp(2, 11 * 60), bay: 4, tech: "marcus", hold: "Water pump arrives Wednesday.",
    jobs: [
      { title: "Coolant leak diagnosis", note: "Pressure test found a weeping pump.", state: "approved", wave: 0, lines: [lab("Pressure test cooling system", 1.0, 4500)] },
      { title: "Water pump and thermostat", note: "", state: "approved", lines: [lab("Replace water pump and thermostat", 3.2), prt("Water pump", 1, 8600, 15400), prt("Thermostat and housing", 1, 3400, 6200)] },
    ], invoices: [{ ago: 10 }] },
  { who: ["Derek Palmer", "(512) 555-0171", "Call"], car: [2013, "Jeep", "Wrangler", "Sport", "SGT7254", 139400], concern: "Grinding from the front wheels when braking.", stage: "in_progress", promised: later(2), bay: null, tech: "dana",
    jobs: [
      { title: "Front brake pads", note: "", state: "approved", wave: 0, lines: [lab("Replace front pads", 1.4), prt("Brake pads, front set", 1, 4800, 8900)] },
      { title: "Rear brake pads", note: "Found while the wheels were off.", state: "approved", lines: [lab("Replace rear pads", 1.2), prt("Brake pads, rear set", 1, 4200, 7900)] },
    ], invoices: [{ ago: 4 }] },
  { who: ["Hannah Lindqvist", "(512) 555-0125", "Text"], car: [2022, "Mazda", "CX-5", "Preferred", "NDK8802", 21480], concern: "Oil change and rotation.", stage: "ready", promised: stamp(0, 12 * 60), bay: null, tech: "marcus",
    jobs: [
      { title: "Oil change", note: "", state: "approved", wave: 0, lines: [lab("Oil and filter change", 0.5), prt("Synthetic 0W-20, 5 qt", 1, 3200, 5900), prt("Oil filter", 1, 600, 1300)] },
      { title: "Tire rotation and balance", note: "", state: "approved", wave: 0, lines: [lab("Rotate and balance four tires", 0.9)] },
    ], invoices: [{ ago: 2 }] },
  { who: ["Walter Beasley", "(512) 555-0198", "Call"], car: [2012, "Buick", "LaCrosse", "CXL", "HRP3319", 112950], concern: "Car would not start this morning.", stage: "ready", promised: stamp(0, 9 * 60), bay: null, tech: "dana",
    jobs: [
      { title: "Battery replacement", note: "Battery failed a load test.", state: "approved", wave: 0, lines: [lab("Replace battery", 0.5), prt("Group 78 battery", 1, 11800, 18900)] },
      { title: "Battery terminal service", note: "", state: "approved", wave: 0, lines: [fee("Clean terminals and apply protectant", 1500)] },
    ], invoices: [{ ago: 7, pay: [{ part: 0.5, method: "Card on shop terminal" }] }] },
  { who: ["Sofia Reyes", "(512) 555-0103", "Text"], car: [2016, "Kia", "Sorento", "LX", "VCT5560", 83210], concern: "Engine misfires on cold starts.", stage: "ready", promised: stamp(0, 8 * 60 + 30), bay: null, tech: "marcus",
    jobs: [{ title: "Spark plugs and ignition coils", note: "Cylinders 2 and 5 misfiring.", state: "approved", wave: 0, lines: [lab("Replace plugs and two coils", 2.0), prt("Spark plugs, set of 4", 1, 3600, 7200), prt("Ignition coil", 2, 4200, 8400)] }],
    invoices: [{ ago: 1, pay: [{ part: 1, method: "Cash" }] }] },
  { who: ["Brandon Tate", "(512) 555-0147", "Call"], car: [2011, "Honda", "Accord", "EX-L", "JZP2145", 164030], concern: "Transmission fluid is overdue.", stage: "closed", promised: stamp(-27, 15 * 60), bay: null, tech: "dana",
    jobs: [
      { title: "Transmission fluid service", note: "", state: "approved", wave: 0, lines: [lab("Drain and fill transmission", 1.2), prt("Honda ATF DW-1, 4 qt", 1, 5200, 9600)] },
      { title: "Leaking pan gasket", note: "Found when the pan was dropped.", state: "approved", wave: 1, lines: [lab("Replace pan gasket", 0.8), prt("Pan gasket", 1, 1800, 3600)] },
    ], invoices: [{ ago: 28, pay: [{ part: 1, method: "Check", ref: "Check 4417" }] }, { ago: 27, pay: [{ part: 1, method: "Check", ref: "Check 4417" }] }] },
  { who: ["Linda Pruitt", "(512) 555-0136", "Text"], car: [2015, "Chrysler", "Town & Country", "Touring", "KLM9937", 126300], concern: "Clunking over bumps in the front.", stage: "closed", promised: stamp(-20, 16 * 60), bay: null, tech: "marcus",
    jobs: [
      { title: "Front struts", note: "Both struts are leaking.", state: "approved", wave: 0, lines: [lab("Replace front struts", 3.0), prt("Strut assembly, front pair", 1, 19800, 34900)] },
      { title: "Four wheel alignment", note: "Needed after the struts.", state: "approved", wave: 1, lines: [lab("Four wheel alignment", 1.0, 5500, 11000)] },
    ], invoices: [{ ago: 21, pay: [{ part: 1, method: "Bank transfer" }] }, { ago: 20, pay: [{ part: 1, method: "Cash" }] }] },
  // An oil change about six months back, so Due soon has a car to remind.
  { who: ["Marisol Vega", "(512) 555-0158", "Text"], car: [2018, "Toyota", "RAV4", "XLE", "MVG4410", 52310], concern: "Oil change.", stage: "closed", promised: stamp(-171, 12 * 60), bay: null, tech: "dana",
    jobs: [{ title: "Oil and filter change", note: "", state: "approved", wave: 0, lines: [lab("Oil and filter change", 0.5), prt("Synthetic 0W-20, 5 qt", 1, 3200, 5900), prt("Oil filter", 1, 600, 1300)] }],
    invoices: [{ ago: 170, pay: [{ part: 1, method: "Cash" }] }] },
];

const parts = [
  ["Synthetic 5W-30, 5 qt", "OIL-5W30-5", "Shelf A1", 14, 6, 3200, 5900],
  ["Synthetic 0W-20, 5 qt", "OIL-0W20-5", "Shelf A1", 11, 6, 3200, 5900],
  ["Oil filter, universal fit", "FIL-OIL-01", "Shelf A2", 24, 10, 650, 1400],
  ["Cabin air filter", "FIL-CAB-02", "Shelf A3", 9, 4, 1100, 3200],
  ["Ceramic brake pads, front set", "BRK-PAD-F", "Shelf B1", 6, 3, 5200, 9800],
  ["Brake pads, rear set", "BRK-PAD-R", "Shelf B1", 4, 3, 4200, 7900],
  ["Brake rotors, front pair", "BRK-ROT-F", "Shelf B2", 3, 2, 9400, 17900],
  ["Group 78 battery", "BAT-G78", "Rack C", 2, 3, 11800, 18900],
  ["Spark plugs, set of 4", "IGN-PLG-4", "Shelf D1", 12, 4, 3600, 7200],
  ["Wiper blades, 22 inch", "WIP-22", "Shelf D2", 1, 4, 900, 2200],
  ["Serpentine belt", "BLT-SRP", "Shelf D3", 5, 2, 2200, 4400],
  ["Coolant, 1 gallon", "CLT-1G", "Shelf A4", 8, 4, 1800, 3200],
];

const visitReasons = [
  ["Priya Raman", "Check A/C after the repair", 0, 10 * 60, 30, "marcus"], ["Greg Sullivan", "Recharge A/C once the compressor is in", 1, 13 * 60, 60, "dana"],
  ["Hannah Lindqvist", "Tire pressure light", 1, 9 * 60, 30, "marcus"], ["James Kowalski", "A/C diagnosis drop off", 2, 8 * 60, 90, "dana"],
  ["Emily Hartman", "Follow up on the ticking noise", 3, 15 * 60, 60, "marcus"], ["Sofia Reyes", "Re-check misfire after 500 miles", 4, 11 * 60, 30, null],
];

// ---------------------------------------------------------------------------------------------------------
async function main() {
  const ownerId = await ensureUser(OWNER.email, OWNER.name);
  const rows = await sql(`select m.shop_id, s.name from public.memberships m join public.shops s on s.id = m.shop_id where m.user_id = ${q(ownerId)}`);
  let shop = rows[0]?.shop_id;
  if (rows[0] && rows[0].name !== DEMO_SHOP) throw new Error(`The demo owner belongs to "${rows[0].name}", not "${DEMO_SHOP}". Nothing was changed.`);
  const asOwner = (body) => sql(`begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${ownerId}","role":"authenticated"}', true); ${body}; commit;`);

  if (!shop) {
    await asOwner(`select public.create_shop(${q(DEMO_SHOP)}, ${q(OWNER.name)})`);
    shop = (await sql(`select shop_id from public.memberships where user_id = ${q(ownerId)}`))[0].shop_id;
  }
  console.log("Demo shop", shop);

  // Staff logins, kept between runs.
  const idOf = {};
  for (const person of STAFF) {
    const email = `${person.key}@demo-auto.invalid`;
    const id = await ensureUser(email, person.name);
    const has = await sql(`select 1 from public.memberships where user_id = ${q(id)}`);
    if (!has.length) await sql(`select public.attach_staff(${q(id)}, ${q(shop)}, ${q(person.name)}, ${q(person.role)}, ${q(`${person.key}@demo-auto`)}, ${q(email)})`);
    await sql(`update public.memberships set must_change_password = false where user_id = ${q(id)}`);
    idOf[person.key] = id;
  }

  // Start clean, then set the shop up the way a real shop would. Uploaded car photos go first, through the storage API.
  await removePhotos(shop);
  const tables = ["inspection_items", "inspections", "order_events", "booking_requests", "stock_moves", "work_log", "payments", "invoice_lines", "invoices", "approval_links", "line_items", "jobs", "appointments", "repair_orders", "vehicle_ownership", "vehicles", "customers", "parts", "invites"];
  await sql(`begin; set local session_replication_role = replica; ${tables.map((t) => `delete from public.${t} where shop_id = ${q(shop)};`).join(" ")} commit;`);
  await sql(`update public.shops set name = ${q(DEMO_SHOP)}, phone = '(512) 555-0100', address = '1840 Burnet Road', city = 'Austin, TX 78757', timezone = ${q(zone)}, labor_rate_cents = 12500, tax_rate_bps = 825, tax_parts = true, tax_labor = false where id = ${q(shop)}`);

  const today = `(select (now() at time zone s.timezone)::date from public.shops s where s.id = ${q(shop)})`;
  const sent = []; // invoice numbers with how many days ago they were sent
  const opened = []; // order number, days ago it was opened
  let invoiceNo = 2000;

  for (const [i, o] of orders.entries()) {
    const number = 1001 + i;
    const lines = [];
    const add = (s) => lines.push(s);
    add(`insert into public.customers (shop_id, name, phone, email, contact) values (${q(shop)}, ${q(o.who[0])}, ${q(o.who[1])}, ${q(`${o.who[0].toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`)}, ${q(o.who[2])}) returning id into c;`);
    const [y, make, model, trim, plate, miles] = o.car;
    const vin = `1HGBH41JXMN${String(109186 + i * 37).padStart(6, "0")}`; // 17 characters, one per car
    add(`v := public.add_vehicle(c, ${y}, ${q(make)}, ${q(model)}, ${q(trim)}, ${q(vin)}, ${q(plate)}, ${miles});`);
    add(`o := public.create_order(v, ${q(o.concern)}, ${miles}, ${q(o.promised)}::timestamp);`);
    const addJob = (job) => {
      add(`j := public.add_job(o, ${q(job.title)}, ${q(job.note)});`);
      for (const [kind, description, qty, cost, price] of job.lines) add(`perform public.add_line(j, ${q(kind)}::public.line_kind, ${q(description)}, ${qty}, ${cost}, ${price});`);
      if (job.state !== "pending") add(`perform public.decide_job(j, ${q(job.state)}::public.approval_state);`);
    };
    const invoices = o.invoices ?? [];
    for (const [wave, inv] of invoices.entries()) {
      for (const job of o.jobs.filter((x) => x.wave === wave)) addJob(job);
      add(`inv := public.send_invoice(o);`);
      invoiceNo += 1;
      sent.push({ number: invoiceNo, ago: inv.ago, pays: (inv.pay ?? []).length, ref: (inv.pay ?? [])[0]?.ref ?? "" });
      for (const pay of inv.pay ?? []) {
        const amount = pay.part === 1 ? `(select total_cents from public.invoices where id = inv)` : `(select (total_cents * ${pay.part})::bigint from public.invoices where id = inv)`;
        add(`perform public.record_payment(inv, ${amount}, ${q(pay.method)}::public.payment_method, ${today}, ${q(pay.ref ?? "")});`);
      }
    }
    for (const job of o.jobs.filter((x) => x.wave === undefined)) addJob(job);
    const tech = o.tech ? q(idOf[o.tech]) : "null";
    add(`perform public.update_order(o, ${tech}::uuid, ${o.bay ?? "null"}::integer, ${q(o.promised)}::timestamp, ${q(o.concern)}, '', ${q(o.hold ?? "")});`);
    add(`perform public.move_order(o, ${q(o.stage)}::public.order_stage);`);
    const first = invoices.length ? Math.max(...invoices.map((x) => x.ago)) + 1 : o.stage === "estimate" ? 0 : [4, 5].includes(i) ? 2 : 1;
    opened.push({ number, ago: first });
    await asOwner(`do $$ declare c uuid; v uuid; o uuid; j uuid; inv uuid; token text; begin ${lines.join(" ")} end $$`);
    process.stdout.write(`order ${number} `);
  }
  console.log("");

  // Parts and visits.
  for (const [name, sku, location, qty, reorder, cost, price] of parts) await asOwner(`select public.add_part(${q(name)}, ${q(sku)}, ${q(location)}, ${qty}, ${reorder}, ${cost}, ${price})`);
  let slot = 0;
  for (const [who, reason, offset, start, minutes, tech] of visitReasons) {
    let day = shift(now.day, offset + slot);
    while (new Date(`${day}T12:00:00Z`).getUTCDay() === 0) day = shift(day, 1); // the shop is closed Sundays
    await asOwner(`select public.book_appointment((select v.id from public.vehicles v join public.vehicle_ownership vo on vo.vehicle_id = v.id and vo.ended_on is null join public.customers c on c.id = vo.customer_id where c.name = ${q(who)} limit 1), ${q(reason)}, ${q(`${day} ${hhmm(start)}`)}::timestamp, ${minutes}, ${tech ? q(idOf[tech]) : "null"}::uuid)`);
  }
  await asOwner(`select public.confirm_appointment(id) from public.appointments where reason in ('Check A/C after the repair', 'Tire pressure light', 'Follow up on the ticking noise')`);

  // Date everything back, so reports have a month and nothing looks created in one minute.
  const back = [];
  for (const o of opened) back.push(`update public.repair_orders set opened_on = ${shift(now.day, -o.ago).replace(/^/, "'")}' where shop_id = ${q(shop)} and number = ${o.number};`);
  for (const s of sent) {
    const at = `${shift(now.day, -s.ago)} 10:30:00 America/Chicago`;
    back.push(`update public.invoices set sent_at = ${q(at)}::timestamptz where shop_id = ${q(shop)} and number = ${s.number};`);
    back.push(`update public.payments set received_on = least(${q(shift(now.day, -s.ago))}::date + 1, ${today}) where shop_id = ${q(shop)} and invoice_id = (select id from public.invoices where shop_id = ${q(shop)} and number = ${s.number});`);
  }
  await sql(`begin; set local session_replication_role = replica; ${back.join(" ")} commit;`);

  const link = await sql(`select o.number from public.repair_orders o where o.shop_id = ${q(shop)} and o.stage = 'approval' limit 1`);
  console.log(`\nDemo shop ready: 14 customers, ${orders.length} orders, ${sent.length} invoices, ${parts.length} parts, ${visitReasons.length} visits.`);
  console.log(`Order ${link[0]?.number} is waiting on approval: open it and press Get customer link to see the customer page.\n`);
  console.log("Sign in (this password is new every run unless DEMO_PASSWORD is set):");
  console.log(`  Owner           ${OWNER.email}`);
  for (const person of STAFF) console.log(`  ${person.role === "technician" ? "Technician     " : "Service writer "} ${person.key}@demo-auto   (type it in the "Email or staff ID" box)`);
  console.log(`  Password        ${password}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
