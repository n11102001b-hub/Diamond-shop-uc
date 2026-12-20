const grid = document.querySelector("#package-grid");
const select = document.querySelector("#package-select");
const form = document.querySelector("#order-form");
const message = document.querySelector("#form-message");

async function loadPackages() {
  try {
    const res = await fetch("/api/packages");
    const packages = await res.json();
    grid.innerHTML = "";
    select.innerHTML = "";
    packages.forEach((p) => {
      const card = document.createElement("article");
      card.className = "package";
      const title = document.createElement("div");
      title.className = "uc";
      title.innerHTML = `${p.uc.toLocaleString("en-US")} <span>UC</span>`;
      const desc = document.createElement("p");
      desc.textContent = "PUBG MOBILE";
      const price = document.createElement("strong");
      price.textContent = p.formattedPrice;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "ВЫБРАТЬ ПАКЕТ";
      button.addEventListener("click", () => {
        select.value = p.id;
        document.querySelector("#purchase").scrollIntoView({ behavior: "smooth" });
      });
      card.append(title, desc, price, button);
      grid.append(card);

      const option = document.createElement("option");
      option.value = p.id;
      option.textContent = `${p.uc.toLocaleString("en-US")} UC — ${p.formattedPrice}`;
      select.append(option);
    });
  } catch {
    grid.textContent = "Не удалось загрузить каталог. Обновите страницу.";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "Создаём заказ…";
  const playerId = document.querySelector("#player-id").value.trim();
  const packageId = select.value;
  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId, packageId })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Не удалось создать заказ.");
    window.location.href = data.checkoutUrl;
  } catch (err) {
    message.textContent = err.message;
  }
});

const params = new URLSearchParams(location.search);
if (params.get("payment") === "success" && params.get("order")) {
  fetch(`/api/orders/${encodeURIComponent(params.get("order"))}`)
    .then(r => r.json())
    .then(o => { message.textContent = `Оплата получена. Статус заказа: ${o.status}.`; })
    .catch(() => {});
} else if (params.get("payment") === "cancelled") {
  message.textContent = "Оплата отменена. Заказ можно оформить повторно.";
}
document.querySelector("#year").textContent = new Date().getFullYear();
loadPackages();
