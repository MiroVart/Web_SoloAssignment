const API_URL = "https://media2.edu.metropolia.fi/restaurant/api/v1";

let restaurants = [];
let selectedRestaurant = null;
let nearestId = null;

const citySelect = document.querySelector("#city-select");
const companySelect = document.querySelector("#company-select");
const nearestButton = document.querySelector("#nearest-button");
const restaurantList = document.querySelector("#restaurant-list");
const statusText = document.querySelector("#status");
const menuDialog = document.querySelector("#menu-dialog");
const menuTitle = document.querySelector("#menu-title");
const menuContent = document.querySelector("#menu-content");
const dailyButton = document.querySelector("#daily-button");
const weeklyButton = document.querySelector("#weekly-button");

const map = L.map("map").setView([64.5, 26], 5);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {}).addTo(
  map,
);
const markerLayer = L.layerGroup().addTo(map);

const showStatus = (message) => {
  statusText.textContent = message;
  statusText.hidden = !message;
};

const fetchJson = async (url) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Virhe ${response.status}`);
  }
  return response.json();
};

const getLatLng = (restaurant) => {
  const [lng, lat] = restaurant.location.coordinates;
  return [lat, lng];
};

const fillSelect = (select, values) => {
  [...new Set(values)].sort().forEach((value) => {
    select.append(new Option(value, value));
  });
};

const createRestaurantItem = (restaurant) => {
  const item = document.createElement("li");
  item.classList.toggle("is-nearest", restaurant._id === nearestId);

  const name = document.createElement("h3");
  name.textContent = restaurant.name;

  const info = document.createElement("p");
  info.textContent = `${restaurant.address}, ${restaurant.city} (${restaurant.company})`;

  const dailyBtn = document.createElement("button");
  dailyBtn.className = "btn";
  dailyBtn.textContent = "Päivän lista";
  dailyBtn.addEventListener("click", () => openMenu(restaurant, "daily"));

  const weeklyBtn = document.createElement("button");
  weeklyBtn.className = "btn btn--outline";
  weeklyBtn.textContent = "Viikon lista";
  weeklyBtn.addEventListener("click", () => openMenu(restaurant, "weekly"));

  item.append(name, info, dailyBtn, " ", weeklyBtn);
  return item;
};

const render = () => {
  const filtered = restaurants.filter(
    (restaurant) =>
      (!citySelect.value || restaurant.city === citySelect.value) &&
      (!companySelect.value || restaurant.company === companySelect.value),
  );

  filtered.sort((a, b) => (b._id === nearestId) - (a._id === nearestId));
  restaurantList.replaceChildren(...filtered.map(createRestaurantItem));
  markerLayer.clearLayers();
  filtered.forEach((restaurant) => {
    const isNearest = restaurant._id === nearestId;
    const marker = L.marker(getLatLng(restaurant), {
      icon: new L.Icon.Default({
        className: isNearest ? "marker-nearest" : "",
      }),
      zIndexOffset: isNearest ? 1000 : 0,
    }).bindPopup(restaurant.name);
    marker.addTo(markerLayer);
    if (isNearest) {
      marker.openPopup();
    }
  });

  if (filtered.length > 0) {
    map.fitBounds(filtered.map(getLatLng), { padding: [30, 30] });
  }
  showStatus(filtered.length === 0 ? "Ravintoloita ei löytynyt." : "");
};

const createCourseList = (courses) => {
  const list = document.createElement("ul");
  courses.forEach((course) => {
    const item = document.createElement("li");
    item.textContent = [course.name, course.diets, course.price]
      .filter(Boolean)
      .join(" | ");
    list.append(item);
  });
  return list;
};

const openMenu = async (restaurant, view) => {
  selectedRestaurant = restaurant;
  menuTitle.textContent = restaurant.name;
  menuContent.textContent = "Ladataan...";
  dailyButton.classList.toggle("btn--outline", view !== "daily");
  weeklyButton.classList.toggle("btn--outline", view !== "weekly");

  if (!menuDialog.open) {
    menuDialog.showModal();
  }
  try {
    const menu = await fetchJson(
      `${API_URL}/restaurants/${view}/${restaurant._id}/fi`,
    );

    if (view === "daily") {
      menuContent.replaceChildren(createCourseList(menu.courses));
    } else {
      const days = menu.days.map((day) => {
        const heading = document.createElement("h3");
        heading.textContent = day.date;
        return [heading, createCourseList(day.courses)];
      });
      menuContent.replaceChildren(...days.flat());
    }
  } catch (error) {
    menuContent.textContent = "Ruokalistan haku epäonnistui.";
  }
};

const findNearest = () => {
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const userPosition = [coords.latitude, coords.longitude];

      const nearest = [...restaurants].sort(
        (a, b) =>
          map.distance(userPosition, getLatLng(a)) -
          map.distance(userPosition, getLatLng(b)),
      )[0];

      nearestId = nearest._id;
      citySelect.value = "";
      companySelect.value = "";
      render();
      showStatus(`Lähin ravintola: ${nearest.name}`);
    },
    () => showStatus("Sijaintia ei voitu hakea."),
  );
};

citySelect.addEventListener("change", render);
companySelect.addEventListener("change", render);
nearestButton.addEventListener("click", findNearest);
dailyButton.addEventListener("click", () =>
  openMenu(selectedRestaurant, "daily"),
);
weeklyButton.addEventListener("click", () =>
  openMenu(selectedRestaurant, "weekly"),
);

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => menuDialog.close());
});

const init = async () => {
  showStatus("Ladataan ravintoloita...");
  try {
    const data = await fetchJson(`${API_URL}/restaurants`);
    restaurants = Array.isArray(data) ? data : data.restaurants;
    fillSelect(
      citySelect,
      restaurants.map((restaurant) => restaurant.city),
    );
    fillSelect(
      companySelect,
      restaurants.map((restaurant) => restaurant.company),
    );
    render();
    map.setView(getLatLng(nearest), 14);
    showStatus(`Lähin ravintola: ${nearest.name}`);
  } catch (error) {
    showStatus("Ravintoloiden haku epäonnistui.");
  }
};

init();
