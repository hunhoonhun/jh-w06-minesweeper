"use strict";

const BOARD_SIZE = 9;
const MINE_COUNT = 10;
const boardElement = document.querySelector("#board");
const mineCountElement = document.querySelector("#mine-count");
const timerElement = document.querySelector("#timer");
const messageElement = document.querySelector("#game-message");
const gameFaceElement = document.querySelector("#game-face");
const startButton = document.querySelector("#start-button");
const restartButton = document.querySelector("#restart-button");

let cells = [];
let flagsPlaced = 0;
let secondsElapsed = 0;
let timerId = null;
let gameStarted = false;
let gameOver = false;

function createBoard() {
  cells = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({
    index,
    isMine: false,
    adjacentMines: 0,
    isRevealed: false,
    isFlagged: false,
    element: null,
  }));

  for (let index = cells.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [cells[index], cells[swapIndex]] = [cells[swapIndex], cells[index]];
  }

  cells.slice(0, MINE_COUNT).forEach((cell) => {
    cell.isMine = true;
  });

  cells.forEach((cell) => {
    cell.adjacentMines = getNeighbors(cell.index).filter(
      (neighborIndex) => cells[neighborIndex].isMine,
    ).length;
  });

  renderBoard();
}

function getNeighbors(index) {
  const row = Math.floor(index / BOARD_SIZE);
  const column = index % BOARD_SIZE;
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
        neighborRow < BOARD_SIZE &&
        neighborColumn >= 0 &&
        neighborColumn < BOARD_SIZE
      ) {
        neighbors.push(neighborRow * BOARD_SIZE + neighborColumn);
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
  mineCountElement.textContent = String(MINE_COUNT - flagsPlaced).padStart(
    3,
    "0",
  );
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
    cell.element.disabled = true;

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
  flagsPlaced = MINE_COUNT;
  updateMineCounter();
  finishGame(true);
}

function finishGame(won) {
  gameOver = true;
  window.clearInterval(timerId);
  gameFaceElement.textContent = won ? "😎" : "😵";
  messageElement.dataset.state = won ? "won" : "lost";
  messageElement.textContent = won
    ? `축하합니다! ${secondsElapsed}초 만에 모든 안전한 칸을 찾았어요.`
    : "지뢰를 밟았어요. 새 게임으로 다시 도전해보세요.";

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
  updateMineCounter();
  createBoard();
}

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startNewGame);
startNewGame();
