// EcoTrack – Interactive Static Website Script

// Mobile Menu Toggle
const menuToggle = document.getElementById("menu-toggle");
const navLinks = document.getElementById("nav-links");
menuToggle.addEventListener("click", () => {
  navLinks.classList.toggle("open");
});

// Scroll Reveal & Stat Counters
const reveals = document.querySelectorAll(".reveal");
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        const numEl = entry.target.querySelector(".stat-num");
        if (numEl && !numEl.dataset.done) {
          animateCounter(numEl);
        }
      }
    });
  },
  { threshold: 0.15 }
);
reveals.forEach((el) => observer.observe(el));

function animateCounter(el) {
  el.dataset.done = "1";
  const target = Number(el.dataset.target);
  const suffix = el.dataset.suffix || "";
  let current = 0;
  const step = Math.max(1, Math.ceil(target / 30));
  const timer = setInterval(() => {
    current += step;
    if (current >= target) {
      el.textContent = `${target}${suffix}`;
      clearInterval(timer);
    } else {
      el.textContent = `${current}${suffix}`;
    }
  }, 30);
}

// Carbon Footprint Calculator
const inpCar = document.getElementById("inp-car");
const inpElec = document.getElementById("inp-elec");
const inpMeat = document.getElementById("inp-meat");
const inpFlights = document.getElementById("inp-flights");

const valCar = document.getElementById("val-car");
const valElec = document.getElementById("val-elec");
const valMeat = document.getElementById("val-meat");
const valFlights = document.getElementById("val-flights");

const co2Total = document.getElementById("co2-total");
const co2Meter = document.getElementById("co2-meter");
const co2Note = document.getElementById("co2-note");

function updateFootprint() {
  const car = Number(inpCar.value);
  const elec = Number(inpElec.value);
  const meat = Number(inpMeat.value);
  const flights = Number(inpFlights.value);

  valCar.textContent = car;
  valElec.textContent = elec;
  valMeat.textContent = meat;
  valFlights.textContent = flights;

  // Approximate annual tons CO2e
  const tons =
    (car * 52 * 0.18) / 1000 +
    (elec * 12 * 0.4) / 1000 +
    (meat * 52 * 2.5) / 1000 +
    flights * 0.25;

  const rounded = tons.toFixed(1);
  co2Total.textContent = rounded;

  const pct = Math.min(100, Math.round((tons / 10) * 100));
  co2Meter.style.width = `${pct}%`;

  if (tons < 3.0) {
    co2Meter.style.background = "#059669";
    co2Note.textContent = "Low impact — well below the global average (4.7t).";
  } else if (tons < 5.5) {
    co2Meter.style.background = "#d97706";
    co2Note.textContent = "Moderate impact — small shifts in transit or diet can help.";
  } else {
    co2Meter.style.background = "#dc2626";
    co2Note.textContent = "High impact — consider reducing flights, car trips, or meat meals.";
  }
}

[inpCar, inpElec, inpMeat, inpFlights].forEach((el) =>
  el.addEventListener("input", updateFootprint)
);
updateFootprint();

// Recycling Filter
const filterBtns = document.querySelectorAll(".filter-btn");
const tipCards = document.querySelectorAll(".tip-card");

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const filter = btn.dataset.filter;
    tipCards.forEach((card) => {
      const match = filter === "all" || card.dataset.cat === filter;
      card.classList.toggle("hidden", !match);
    });
  });
});

// Eco-Friendly Challenges (localStorage)
const checkboxes = document.querySelectorAll("#challenge-list input[type='checkbox']");
const challengeScore = document.getElementById("challenge-score");
const challengeBar = document.getElementById("challenge-bar");

function loadChallenges() {
  const saved = JSON.parse(localStorage.getItem("ecotrack_challenges") || "{}");
  checkboxes.forEach((cb) => {
    cb.checked = !!saved[cb.dataset.id];
  });
  updateChallengesUI();
}

function updateChallengesUI() {
  const total = checkboxes.length;
  const done = Array.from(checkboxes).filter((c) => c.checked).length;
  challengeScore.textContent = `${done} / ${total} completed`;
  challengeBar.style.width = `${Math.round((done / total) * 100)}%`;

  const saved = {};
  checkboxes.forEach((cb) => {
    saved[cb.dataset.id] = cb.checked;
  });
  localStorage.setItem("ecotrack_challenges", JSON.stringify(saved));
}

checkboxes.forEach((cb) => cb.addEventListener("change", updateChallengesUI));
loadChallenges();

// Daily Eco-Tip Rotator
const tips = [
  "“Switching to LED bulbs uses up to 80% less energy than traditional incandescent lighting.”",
  "“Air-drying your clothes instead of using a dryer can cut household laundry emissions in half.”",
  "“Bringing a reusable tote bag saves an average of 300+ single-use plastic bags per year.”",
  "“Lowering your thermostat by just 1°C can reduce heating energy use by up to 10%.”",
  "“Composting food scraps keeps methane-producing waste out of landfills.”",
  "“Washing clothes in cold water saves up to 90% of the energy used by a washing machine.”",
];
let tipIndex = 0;
const tipText = document.getElementById("daily-tip-text");
const btnNextTip = document.getElementById("btn-next-tip");

btnNextTip.addEventListener("click", () => {
  tipText.style.opacity = "0";
  setTimeout(() => {
    tipIndex = (tipIndex + 1) % tips.length;
    tipText.textContent = tips[tipIndex];
    tipText.style.opacity = "1";
  }, 200);
});
