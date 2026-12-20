require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const Database = require("better-sqlite3");
const Stripe = require("stripe");
const crypto = require("crypto");
const path = require("path");
const { fulfillPaidOrder } = require("./topup");

const app = express();
const db = new Database(path.join(__dirname, "..", "data", "shop.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  uc INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  payment_session TEXT,
  fulfillment_ref TEXT,
  created_at TEXT NOT NULL
);
`);

const packages = [
  { id: "uc-60", uc: 60, amount: 99, currency: "eur", title: "60 UC" },
  { id: "uc-325", uc: 325, amount: 499, currency: "eur", title: "325 UC" },
  { id: "uc-660", uc: 660, amount: 999, currency: "eur", title: "660 UC" },
  { id: "uc-1800", uc: 1800, amount: 2499, currency: "eur", title: "1,800 UC" },
  { id: "uc-3850", uc: 3850, amount: 4999, currency: "eur", title: "3,850 UC" },
  { id: "uc-8100", uc: 8100, amount: 9999, currency: "eur", title: "8,100 UC" }
];

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null;

app.use(helmet({ contentSecurityPolicy: false }));
// Stripe requires the raw request body for signature verification.
app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.sendStatus(503);
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook signature error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const order = db.prepare("SELECT * FROM orders WHERE payment_session = ?").get(session.id);
    if (order && order.status === "pending_payment") {
      db.prepare("UPDATE orders SET status = ? WHERE id = ?").run("paid", order.id);
      try {
        const result = await fulfillPaidOrder(order);
        if (result && result.ok) {
          db.prepare("UPDATE orders SET status = ?, fulfillment_ref = ? WHERE id = ?")
            .run("fulfilled", result.reference || null, order.id);
        } else {
          db.prepare("UPDATE orders SET status = ? WHERE id = ?").run("paid_needs_review", order.id);
        }
      } catch (e) {
        console.error("Fulfillment error:", e.message);
        db.prepare("UPDATE orders SET status = ? WHERE id = ?").run("paid_needs_review", order.id);
      }
    }
  }
  res.json({ received: true });
});

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/packages", (_req, res) => {
  res.json(packages.map(p => ({ ...p, formattedPrice: (p.amount / 100).toFixed(2) + " €" })));
});

app.post("/api/orders", async (req, res) => {
  const { playerId, packageId } = req.body || {};
  if (typeof playerId !== "string" || !/^[0-9]{5,20}$/.test(playerId.trim())) {
    return res.status(400).json({ error: "Введите корректный PUBG MOBILE Player ID (5–20 цифр)." });
  }
  const pack = packages.find(p => p.id === packageId);
  if (!pack) return res.status(400).json({ error: "Выберите доступный пакет UC." });
  if (!stripe) return res.status(503).json({ error: "Оплата пока не настроена. Администратор должен добавить Stripe test/live keys." });

  const id = crypto.randomUUID();
  db.prepare(`INSERT INTO orders
    (id, player_id, package_id, uc, amount, currency, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, playerId.trim(), pack.id, pack.uc, pack.amount, pack.currency, "pending_payment", new Date().toISOString());

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{
        quantity: 1,
        price_data: {
          currency: pack.currency,
          unit_amount: pack.amount,
          product_data: { name: `PUBG MOBILE ${pack.title}` }
        }
      }],
      metadata: { orderId: id, playerId: playerId.trim(), packageId: pack.id },
      success_url: `${process.env.BASE_URL || "http://localhost:3000"}/?payment=success&order=${id}`,
      cancel_url: `${process.env.BASE_URL || "http://localhost:3000"}/?payment=cancelled&order=${id}`
    });
    db.prepare("UPDATE orders SET payment_session = ? WHERE id = ?").run(session.id, id);
    res.json({ checkoutUrl: session.url });
  } catch (e) {
    db.prepare("UPDATE orders SET status = ? WHERE id = ?").run("payment_error", id);
    console.error(e);
    res.status(502).json({ error: "Не удалось создать платёжную сессию. Попробуйте позже." });
  }
});

app.get("/api/orders/:id", (req, res) => {
  const order = db.prepare("SELECT id, uc, amount, currency, status, created_at FROM orders WHERE id = ?")
    .get(req.params.id);
  if (!order) return res.status(404).json({ error: "Заказ не найден." });
  res.json(order);
});

app.get("/api/admin/orders", (req, res) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) return res.sendStatus(401);
  const rows = db.prepare("SELECT id, player_id, uc, amount, currency, status, created_at FROM orders ORDER BY created_at DESC LIMIT 200").all();
  res.json(rows);
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Diamond-shop running at http://localhost:${port}`));
