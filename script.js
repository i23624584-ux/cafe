document.querySelectorAll('a[href="#menu"], a[href="#visit"], a[href="#reservation"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }

    const heading = document.getElementById(link.hash.slice(1));
    heading.focus({ preventScroll: true });
  });
});

const photoDialog = document.querySelector(".menu-photo-dialog");
const enlargedPhoto = photoDialog.querySelector(".menu-photo-large");
const photoName = document.getElementById("photo-name");
const photoPrice = document.getElementById("photo-price");

document.querySelectorAll(".menu-photo-button").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".menu-card");
    const thumbnail = button.querySelector("img");

    enlargedPhoto.src = thumbnail.src;
    enlargedPhoto.alt = thumbnail.alt;
    photoName.textContent = card.querySelector("h3").textContent;
    photoPrice.textContent = card.querySelector("p").textContent;
    photoDialog.showModal();
  });
});

photoDialog.addEventListener("click", (event) => {
  if (event.target === photoDialog) {
    photoDialog.close();
  }
});

const reservationForm = document.getElementById("reservation-form");
const saveReservationButton = document.getElementById("reservation-save");
const cancelReservationButton = document.getElementById("reservation-cancel");
const nickname = reservationForm.elements.namedItem("nickname");
const menu = reservationForm.elements.namedItem("menu");
const quantity = reservationForm.elements.namedItem("quantity");
const pickupTime = reservationForm.elements.namedItem("pickupTime");
const reservationStatus = document.getElementById("reservation-status");
const reservationList = document.getElementById("reservation-list");
const reservationCount = document.getElementById("reservation-count");
const reservationEmpty = document.getElementById("reservation-empty");
const reservationStorageKey = "jageun-eondeok-reservation-memos";
let editingReservationId = null;

const reservationFields = [
  {
    input: nickname,
    error: document.getElementById("nickname-error"),
    message() {
      const value = nickname.value.trim();
      if (!value) return "별명을 입력해 주세요.";
      return value.length > nickname.maxLength ? "별명은 20자까지 입력할 수 있어요." : "";
    },
  },
  {
    input: menu,
    error: document.getElementById("menu-error"),
    message: () => menu.value ? "" : "메뉴를 골라 주세요.",
  },
  {
    input: quantity,
    error: document.getElementById("quantity-error"),
    message() {
      if (quantity.validity.badInput) return "개수는 숫자로 입력해 주세요.";
      if (!quantity.value) return "개수를 입력해 주세요.";
      const value = quantity.valueAsNumber;
      if (!Number.isInteger(value)) return "개수는 소수점 없이 입력해 주세요.";
      if (value < 1 || value > 10) return "개수는 1개부터 10개까지 입력해 주세요.";
      return "";
    },
  },
  {
    input: pickupTime,
    error: document.getElementById("pickup-error"),
    message: () => pickupTime.validity.badInput ? "찾을 시간의 시와 분을 모두 입력해 주세요." : "",
  },
];

function showReservationError(field, message) {
  field.error.textContent = message;
  field.error.hidden = !message;
  if (message) {
    field.input.setAttribute("aria-invalid", "true");
  } else {
    field.input.removeAttribute("aria-invalid");
  }
}

function validateReservationField(field) {
  const message = field.message();
  showReservationError(field, message);
  return !message;
}

function readReservations() {
  const saved = JSON.parse(localStorage.getItem(reservationStorageKey) ?? "[]");
  if (!Array.isArray(saved)) throw new TypeError("저장된 메모 형식이 올바르지 않아요.");
  return saved.map((reservation, index) => ({
    ...reservation,
    id: reservation.id ?? `legacy-${index}`,
  }));
}

function setReservationEditMode(id) {
  editingReservationId = id;
  saveReservationButton.textContent = id === null ? "저장" : "변경 저장";
  cancelReservationButton.hidden = id === null;
  reservationFields.forEach((field) => showReservationError(field, ""));
}

function editReservation(reservation) {
  nickname.value = reservation.nickname;
  menu.value = reservation.menu;
  quantity.value = reservation.quantity;
  pickupTime.value = reservation.pickupTime;
  setReservationEditMode(reservation.id);
  reservationStatus.textContent = "";
  nickname.focus();
}

function deleteReservation(id) {
  if (!window.confirm("정말 지울까요?")) return;

  let remaining;
  try {
    remaining = readReservations().filter((reservation) => reservation.id !== id);
    localStorage.setItem(reservationStorageKey, JSON.stringify(remaining));
  } catch {
    reservationStatus.textContent = "이 브라우저에서 메모를 지울 수 없어요.";
    return;
  }

  if (editingReservationId === id) {
    reservationForm.reset();
    setReservationEditMode(null);
  }
  renderReservations(remaining);
  reservationStatus.textContent = "메모를 지웠어요.";
  document.getElementById("reservation-list-heading").focus({ preventScroll: true });
}

function reservationAction(label, description, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "reservation-action";
  button.textContent = label;
  button.setAttribute("aria-label", `${label}: ${description}`);
  button.addEventListener("click", onClick);
  return button;
}

function renderReservations(reservations) {
  const rows = reservations.map((reservation) => {
    const row = document.createElement("li");
    const summary = document.createElement("span");
    const time = reservation.pickupTime || "미정";
    summary.textContent = `${reservation.menu} · ${reservation.quantity}개 · 찾을 시간 ${time}`;
    const actions = document.createElement("div");
    actions.className = "reservation-controls";
    actions.append(
      reservationAction("고치기", summary.textContent, () => editReservation(reservation)),
      reservationAction("지우기", summary.textContent, () => deleteReservation(reservation.id)),
    );
    row.append(summary, actions);
    return row;
  });
  reservationList.replaceChildren(...rows);
  reservationCount.textContent = `예약 ${rows.length}건`;
  reservationCount.hidden = false;
  reservationList.hidden = rows.length === 0;
  reservationEmpty.hidden = rows.length > 0;
}

for (const field of reservationFields) {
  field.input.addEventListener("input", () => {
    reservationStatus.textContent = "";
    if (!field.error.hidden) validateReservationField(field);
  });
}

cancelReservationButton.addEventListener("click", () => {
  reservationForm.reset();
  setReservationEditMode(null);
  reservationStatus.textContent = "";
  nickname.focus();
});

reservationForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (saveReservationButton.disabled) return;
  reservationStatus.textContent = "";

  const invalidFields = reservationFields.filter((field) => !validateReservationField(field));
  if (invalidFields.length > 0) {
    invalidFields[0].input.focus();
    return;
  }

  saveReservationButton.disabled = true;
  const editing = editingReservationId !== null;
  let reservations;
  try {
    reservations = readReservations();
    const values = {
      nickname: nickname.value.trim(),
      menu: menu.value,
      quantity: quantity.valueAsNumber,
      pickupTime: pickupTime.value,
    };
    if (editing) {
      const index = reservations.findIndex((reservation) => reservation.id === editingReservationId);
      if (index === -1) {
        renderReservations(reservations);
        reservationStatus.textContent = "이 메모는 이미 지워졌어요. 고치기를 취소해 주세요.";
        return;
      }
      const [previous] = reservations.splice(index, 1);
      reservations.unshift({ ...previous, ...values });
    } else {
      const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
      reservations.unshift({ id, ...values });
    }
    localStorage.setItem(reservationStorageKey, JSON.stringify(reservations));
  } catch {
    reservationStatus.textContent = "저장하지 못했어요. 다시 눌러 주세요";
    return;
  } finally {
    // Keep the button disabled through a second tap after the synchronous write.
    setTimeout(() => {
      saveReservationButton.disabled = false;
    }, 600);
  }

  renderReservations(reservations);
  reservationForm.reset();
  setReservationEditMode(null);
  reservationStatus.textContent = editing ? "메모를 고쳤어요." : "메모를 저장했어요.";
});

try {
  renderReservations(readReservations());
} catch {
  reservationCount.hidden = true;
  reservationEmpty.hidden = true;
  reservationStatus.textContent = "이 브라우저의 저장된 메모를 불러올 수 없어요.";
}
