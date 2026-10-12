"use strict";

const DIFFICULTIES = {
  beginner: { rows: 9, columns: 9, mines: 10 },
  intermediate: { rows: 16, columns: 16, mines: 40 },
  expert: { rows: 16, columns: 30, mines: 99 },
};
const boardElement = document.querySelector("#board");
const mineCountElement = document.querySelector("#mine-count");
const timerElement = document.querySelector("#timer");
const messageElement = document.querySelector("#game-message");
const gameFaceElement = document.querySelector("#game-face");
const bestRecordElement = document.querySelector("#best-record");
const startButton = document.querySelector("#start-button");
const restartButton = document.querySelector("#restart-button");
const difficultyButtons = document.querySelectorAll(".difficulty-button");
const confettiLayer = document.querySelector("#confetti-layer");

let activeDifficulty = "beginner";
let cells = [];
let flagsPlaced = 0;
let secondsElapsed = 0;
let timerId = null;
let gameStarted = false;
let gameOver = false;

function getDifficulty() {
  return DIFFICULTIES[activeDifficulty];
}

function createBoard() {
  const { rows, columns, mines } = getDifficulty();
  cells = Array.from({ length: rows * columns }, (_, index) => ({
    index,
    isMine: false,
    adjacentMines: 0,
    isRevealed: false,
    isFlagged: false,
    element: null,
  }));

  const minePositions = cells.map((cell) => cell.index);
  for (let index = minePositions.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [minePositions[index], minePositions[swapIndex]] = [
      minePositions[swapIndex],
      minePositions[index],
    ];
  }

  minePositions.slice(0, mines).forEach((mineIndex) => {
    cells[mineIndex].isMine = true;
  });

  cells.forEach((cell) => {
    cell.adjacentMines = getNeighbors(cell.index).filter(
      (neighborIndex) => cells[neighborIndex].isMine,
    ).length;
  });

  renderBoard();
  boardElement.style.setProperty("--board-columns", String(columns));
  boardElement.style.setProperty("--board-rows", String(rows));
  boardElement.style.setProperty(
    "--board-min-width",
    `${columns * 16 + (columns - 1) * 4 + 20}px`,
  );
  boardElement.dataset.difficulty = activeDifficulty;
  boardElement.setAttribute(
    "aria-label",
    `${rows}행 ${columns}열 지뢰찾기 보드`,
  );
}

function getNeighbors(index) {
  const { rows, columns } = getDifficulty();
  const row = Math.floor(index / columns);
  const column = index % columns;
  const neighbors = [];

  for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
    for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
      if (rowOffset === 0 && columnOffset === 0) {
        continue;
      }

      const neighborRow = row + rowOffset;
      const neighborColumn = column + columnOffset;

      if (
        neighborRow >= 0 &&
        neighborRow < rows &&
        neighborColumn >= 0 &&
        neighborColumn < columns
      ) {
        neighbors.push(neighborRow * columns + neighborColumn);
      }
    }
  }

  return neighbors;
}

function renderBoard() {
  const fragment = document.createDocumentFragment();

  cells.forEach((cell) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cell";
    button.setAttribute("role", "gridcell");
    button.setAttribute("aria-label", `닫힌 칸 ${cell.index + 1}`);
    button.dataset.index = String(cell.index);
    button.disabled = !gameStarted;
    button.addEventListener("click", () => revealCell(cell.index));
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      toggleFlag(cell.index);
    });
    button.addEventListener("mousedown", (event) => {
      if ((event.buttons & 3) === 3) {
        event.preventDefault();
        chordCell(cell.index);
      }
    });
    cell.element = button;
    fragment.append(button);
  });

  boardElement.replaceChildren(fragment);
}

function startGame() {
  if (gameStarted || gameOver) {
    return;
  }

  gameStarted = true;
  startButton.disabled = true;
  messageElement.textContent = "안전한 칸을 찾아보세요.";
  cells.forEach((cell) => {
    cell.element.disabled = false;
  });
  timerId = window.setInterval(() => {
    secondsElapsed += 1;
    timerElement.textContent = String(Math.min(secondsElapsed, 999)).padStart(
      3,
      "0",
    );
  }, 1000);
}

function updateMineCounter() {
  mineCountElement.textContent = String(
    getDifficulty().mines - flagsPlaced,
  ).padStart(3, "0");
}

function chordCell(index) {
  const cell = cells[index];

  if (
    !gameStarted ||
    gameOver ||
    !cell.isRevealed ||
    cell.adjacentMines === 0
  ) {
    return;
  }

  const neighbors = getNeighbors(index);
  const adjacentFlags = neighbors.filter(
    (neighborIndex) => cells[neighborIndex].isFlagged,
  ).length;

  if (adjacentFlags !== cell.adjacentMines) {
    return;
  }

  neighbors.forEach((neighborIndex) => {
    if (gameOver) {
      return;
    }

    const neighbor = cells[neighborIndex];
    if (!neighbor.isRevealed && !neighbor.isFlagged) {
      revealCell(neighborIndex);
    }
  });
}

function revealCell(index) {
  const cell = cells[index];

  if (!gameStarted || gameOver || cell.isRevealed || cell.isFlagged) {
    return;
  }

  if (cell.isMine) {
    cell.element.classList.add("exploded");
    cell.element.textContent = "✹";
    cell.element.setAttribute("aria-label", "폭발한 지뢰");
    finishGame(false);
    return;
  }

  revealSafeCells(index);
  checkForWin();
}

function revealSafeCells(startIndex) {
  const pending = [startIndex];

  while (pending.length > 0) {
    const index = pending.pop();
    const cell = cells[index];

    if (cell.isRevealed || cell.isFlagged || cell.isMine) {
      continue;
    }

    cell.isRevealed = true;
    cell.element.classList.add("revealed");

    if (cell.adjacentMines > 0) {
      cell.element.textContent = String(cell.adjacentMines);
      cell.element.dataset.number = String(cell.adjacentMines);
      cell.element.setAttribute(
        "aria-label",
        `주변에 지뢰 ${cell.adjacentMines}개`,
      );
      continue;
    }

    cell.element.setAttribute("aria-label", "빈 칸");
    getNeighbors(index).forEach((neighborIndex) => {
      const neighbor = cells[neighborIndex];
      if (!neighbor.isRevealed && !neighbor.isFlagged && !neighbor.isMine) {
        pending.push(neighborIndex);
      }
    });
  }
}

function toggleFlag(index) {
  const cell = cells[index];

  if (!gameStarted || gameOver || cell.isRevealed) {
    return;
  }

  cell.isFlagged = !cell.isFlagged;
  flagsPlaced += cell.isFlagged ? 1 : -1;
  cell.element.classList.toggle("flagged", cell.isFlagged);
  cell.element.textContent = cell.isFlagged ? "⚑" : "";
  cell.element.setAttribute(
    "aria-label",
    cell.isFlagged ? "깃발이 꽂힌 칸" : `닫힌 칸 ${cell.index + 1}`,
  );
  updateMineCounter();
}

function checkForWin() {
  const { mines } = getDifficulty();
  const allSafeCellsRevealed = cells.every(
    (cell) => cell.isMine || cell.isRevealed,
  );

  if (!allSafeCellsRevealed) {
    return;
  }

  cells.forEach((cell) => {
    if (cell.isMine && !cell.isFlagged) {
      cell.isFlagged = true;
      cell.element.classList.add("flagged");
      cell.element.textContent = "⚑";
      cell.element.setAttribute("aria-label", "깃발이 꽂힌 지뢰");
    }
  });
  flagsPlaced = mines;
  updateMineCounter();
  finishGame(true);
}

function finishGame(won) {
  gameOver = true;
  window.clearInterval(timerId);
  gameFaceElement.textContent = won ? "😎" : "😵";
  messageElement.dataset.state = won ? "won" : "lost";
  if (won) {
    const recordKey = `minesweeper-best-${activeDifficulty}`;
    const previousBest = localStorage.getItem(recordKey);
    const isNewRecord =
      previousBest === null || secondsElapsed < Number(previousBest);

    if (isNewRecord) {
      localStorage.setItem(recordKey, String(secondsElapsed));
      messageElement.textContent = `신기록! ${secondsElapsed}초 만에 모두 찾았어요!`;
      launchConfetti();
    } else {
      messageElement.textContent = `축하합니다! ${secondsElapsed}초 만에 모든 안전한 칸을 찾았어요.`;
    }
    updateBestRecord();
  } else {
    messageElement.textContent = "지뢰를 밟았어요. 다시 시작해 도전해보세요.";
  }

  if (!won) {
    cells.forEach((cell) => {
      if (cell.isMine) {
        cell.element.classList.add("mine-hit");
        cell.element.textContent = "✹";
        cell.element.setAttribute("aria-label", "지뢰");
      } else if (cell.isFlagged) {
        cell.element.textContent = "×";
        cell.element.setAttribute("aria-label", "잘못 표시한 깃발");
      }
    });
  }

  cells.forEach((cell) => {
    cell.element.disabled = true;
  });
}

function startNewGame() {
  window.clearInterval(timerId);
  flagsPlaced = 0;
  secondsElapsed = 0;
  gameStarted = false;
  gameOver = false;
  timerId = null;
  timerElement.textContent = "000";
  startButton.disabled = false;
  gameFaceElement.textContent = "🙂";
  messageElement.textContent = "시작 버튼을 눌러 게임을 시작하세요.";
  delete messageElement.dataset.state;
  confettiLayer.replaceChildren();
  updateMineCounter();
  updateBestRecord();
  createBoard();
}

function updateBestRecord() {
  const best = localStorage.getItem(`minesweeper-best-${activeDifficulty}`);
  bestRecordElement.querySelector("span").textContent =
    best === null ? "--" : `${best}초`;
}

function selectDifficulty(event) {
  const selectedButton = event.currentTarget;
  if (selectedButton.dataset.level === activeDifficulty) {
    return;
  }

  activeDifficulty = selectedButton.dataset.level;
  difficultyButtons.forEach((button) => {
    const isSelected = button === selectedButton;
    button.classList.toggle("is-selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
  startNewGame();
}

function launchConfetti() {
  const colors = ["#39715d", "#a6bd91", "#e6a56d", "#d67563", "#829fc0"];
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < 90; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.setProperty("--x", `${Math.random() * 100}%`);
    piece.style.setProperty("--drift", `${Math.random() * 240 - 120}px`);
    piece.style.setProperty("--duration", `${2.2 + Math.random() * 2}s`);
    piece.style.setProperty("--delay", `${Math.random() * 0.7}s`);
    piece.style.setProperty(
      "--color",
      colors[Math.floor(Math.random() * colors.length)],
    );
    piece.style.setProperty("--rotation", `${Math.random() * 720}deg`);
    fragment.append(piece);
  }

  confettiLayer.replaceChildren(fragment);
  window.setTimeout(() => confettiLayer.replaceChildren(), 5500);
}

difficultyButtons.forEach((button) => {
  button.addEventListener("click", selectDifficulty);
});
startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startNewGame);
startNewGame();
