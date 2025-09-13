const socket = io();

// Wait for DOM to be loaded before selecting elements
document.addEventListener('DOMContentLoaded', function() {
    // Select DOM elements with null checks
    const playerChoiceImg = document.getElementById("player-choice");
    const opponentChoiceImg = document.getElementById("opponent-choice");
    const choices = document.querySelectorAll(".choose img[data-choice]");
    const resetBtn = document.getElementById("reset-btn");
    const friendBtn = document.getElementById("friend-btn");
    const botBtn = document.getElementById("bot-btn");
    const resultDisplay = document.getElementById("result");
    const playerScoreDisplay = document.querySelector("#player-score, .score span:first-child");
    const opponentScoreDisplay = document.querySelector("#opponent-score, .score span:last-child");
    const roundDisplay = document.getElementById("round");
    const playerNameDisplay = document.getElementById("player-name") || document.querySelector(".score span");
    const opponentNameDisplay = document.getElementById("opponent-name") || document.querySelector(".score span");
    const roomModal = document.getElementById("friend-modal"); // Consistent ID from HTML
    const playerNameInput = document.getElementById("playerName") || document.getElementById("playerNameInput");
    const roomIdInput = document.getElementById("roomIdInput");
    const createRoomBtn = document.getElementById("createRoomBtn");
    const joinRoomBtn = document.getElementById("joinRoomBtn");
    const closeModalBtn = document.querySelector(".close-btn") || document.getElementById("closeModalBtn");
    const roomLinkContainer = document.getElementById("room-link-container");
    const roomLinkInput = document.getElementById("roomLinkInput");
    const copyLinkBtn = document.getElementById("copyLinkBtn");
    const song = document.getElementById("song");
    const icon = document.getElementById("icon");

    // Log missing elements for debugging
    if (!playerScoreDisplay) console.warn("playerScoreDisplay not found");
    if (!opponentScoreDisplay) console.warn("opponentScoreDisplay not found");
    if (!resultDisplay) console.warn("resultDisplay not found");
    if (!roundDisplay) console.warn("roundDisplay not found");
    if (!playerChoiceImg) console.warn("playerChoiceImg not found");
    if (!opponentChoiceImg) console.warn("opponentChoiceImg not found");

    let isPlaying = true;
    let playerScore = 0;
    let opponentScore = 0;
    let round = 1;
    let gameMode = 'bot'; // Default to single-player bot mode
    let currentRoomId = null;
    let currentPlayerName = ''; // Track current player name

    const weapons = ["rock", "paper", "scissors"];
    const outcomes = {
        rock: 'scissors',
        paper: 'rock',
        scissors: 'paper'
    };

    // Helper function to safely update text content
    function safeTextUpdate(element, text) {
        if (element) {
            element.textContent = text;
        }
    }

    // Helper function to safely update image src
    function safeImageUpdate(imgElement, src) {
        if (imgElement && src) {
            imgElement.src = src;
        }
    }

    // Helper to toggle choice buttons (add visual feedback)
    function toggleChoices(enabled) {
        if (choices && choices.length > 0) {
            choices.forEach(choice => {
                if (choice) {
                    choice.style.pointerEvents = enabled ? "auto" : "none";
                    choice.style.opacity = enabled ? "1" : "0.5";
                }
            });
        }
    }

    // Helper function to reset game
    function resetGame(mode) {
        playerScore = 0;
        opponentScore = 0;
        round = 1;
        
        safeTextUpdate(playerScoreDisplay, "0");
        safeTextUpdate(opponentScoreDisplay, "0");
        safeTextUpdate(roundDisplay, "Round 1");
        safeTextUpdate(resultDisplay, "Pick your weapon to start!");
        
        safeImageUpdate(playerChoiceImg, "asset/rock.png");
        safeImageUpdate(opponentChoiceImg, "asset/rock.png");
        
        toggleChoices(true);

        if (mode === 'bot') {
            safeTextUpdate(playerNameDisplay, "You:");
            safeTextUpdate(opponentNameDisplay, "Opponent: Bot");
            if (currentRoomId) {
                socket.emit('leaveRoom', { roomId: currentRoomId }); // Emit to notify server
                currentRoomId = null;
            }
        } else {
            // Multiplayer setup handled by modal
            safeTextUpdate(playerNameDisplay, "You:");
            safeTextUpdate(opponentNameDisplay, "Opponent:");
        }
    }

    // Bot AI logic
    function getBotChoice() {
        const randomIndex = Math.floor(Math.random() * 3);
        return weapons[randomIndex];
    }

    // Single-player game logic
    function determineWinnerSinglePlayer(playerChoice, botChoice) {
        if (playerChoice === botChoice) {
            return "It's a tie!";
        }
        if (outcomes[playerChoice] === botChoice) {
            playerScore++;
            return "You win!";
        }
        opponentScore++;
        return "Bot wins!";
    }

    function updateSinglePlayerGame(playerChoice) {
        if (!resultDisplay || !playerChoiceImg || !opponentChoiceImg) {
            console.error("Required elements not found for single player game");
            return;
        }

        const botChoice = getBotChoice();
        safeTextUpdate(resultDisplay, "Rock, paper, scissors...");
        
        playerChoiceImg.classList.add("shake");
        opponentChoiceImg.classList.add("shake");

        setTimeout(() => {
            safeImageUpdate(playerChoiceImg, `asset/${playerChoice}.png`);
            safeImageUpdate(opponentChoiceImg, `asset/${botChoice}.png`);
            playerChoiceImg.classList.remove("shake");
            opponentChoiceImg.classList.remove("shake");

            const result = determineWinnerSinglePlayer(playerChoice, botChoice);
            safeTextUpdate(resultDisplay, result);
            safeTextUpdate(playerScoreDisplay, playerScore.toString());
            safeTextUpdate(opponentScoreDisplay, opponentScore.toString());
            round++;
            safeTextUpdate(roundDisplay, `Round ${round}`);
        }, 1500);
    }

    // Multiplayer UI events and logic
    if (friendBtn) {
        friendBtn.addEventListener("click", () => {
            gameMode = 'multiplayer';
            resetGame(gameMode);
            if (roomModal) {
                roomModal.style.display = "flex";
            }
            if (roomLinkContainer) {
                roomLinkContainer.style.display = "none";
            }
            if (roomIdInput) {
                roomIdInput.value = "";
            }
            if (playerNameInput) {
                playerNameInput.focus();
            }
        });
    }

    if (botBtn) {
        botBtn.addEventListener("click", () => {
            gameMode = 'bot';
            resetGame(gameMode);
        });
    }

    // Choice selection listener
    if (choices && choices.length > 0) {
        choices.forEach(choice => {
            if (choice) {
                choice.addEventListener("click", () => {
                    const playerChoice = choice.dataset.choice;
                    if (playerChoice && gameMode === 'multiplayer' && currentRoomId) {
                        socket.emit('makeChoice', { roomId: currentRoomId, choice: playerChoice });
                        toggleChoices(false); // Disable until next round
                    } else if (playerChoice && gameMode === 'bot') {
                        updateSinglePlayerGame(playerChoice);
                    }
                });
            }
        });
    }

    // Reset button handler
    if (resetBtn) {
        resetBtn.addEventListener("click", () => {
            resetGame(gameMode);
        });
    }

    // Initial setup
    resetGame(gameMode);

    // Audio control
    if (icon && song) {
        icon.onclick = function() {
            if (isPlaying) {
                song.pause();
                icon.classList.remove("fa-volume-high");
                icon.classList.add("fa-volume-xmark");
            } else {
                song.play();
                icon.classList.remove("fa-volume-xmark");
                icon.classList.add("fa-volume-high");
            }
            isPlaying = !isPlaying;
        };

        document.addEventListener('click', () => {
            if (song.paused) {
                song.play().catch(e => console.log("Autoplay prevented:", e));
            }
        }, { once: true });
    }

    // Check URL for room ID on page load
    window.addEventListener('load', () => {
        const urlParams = new URLSearchParams(window.location.search);
        const roomIdFromUrl = urlParams.get('room');
        if (roomIdFromUrl && roomModal && roomIdInput) {
            roomIdInput.value = roomIdFromUrl;
            gameMode = 'multiplayer';
            roomModal.style.display = "flex";
        }
    });

    if (closeModalBtn && roomModal) {
        closeModalBtn.addEventListener("click", () => {
            roomModal.style.display = "none";
        });
    }

    if (createRoomBtn && playerNameInput) {
        createRoomBtn.addEventListener("click", () => {
            const playerName = playerNameInput.value.trim();
            if (!playerName) {
                alert("Please enter your name!");
                return;
            }
            const roomId = Math.random().toString(36).substr(2, 6);
            socket.emit('joinRoom', { roomId, playerName });
            currentRoomId = roomId;
            currentPlayerName = playerName;
            
            const roomLink = `${window.location.origin}/?room=${roomId}`;
            if (roomLinkInput) {
                roomLinkInput.value = roomLink;
            }
            if (roomLinkContainer) {
                roomLinkContainer.style.display = "block";
            }
            
            safeTextUpdate(playerNameDisplay, `${playerName}:`);
            safeTextUpdate(opponentNameDisplay, `Opponent: Waiting...`);
            safeTextUpdate(resultDisplay, "Share the link and wait for your friend to join!");
            
            toggleChoices(false); // Disable until game starts
        });
    }

    if (joinRoomBtn && playerNameInput && roomIdInput) {
        joinRoomBtn.addEventListener("click", () => {
            const playerName = playerNameInput.value.trim();
            const roomId = roomIdInput.value.trim();
            if (!playerName || !roomId) {
                alert("Please enter your name and a room ID!");
                return;
            }
            
            socket.emit('joinRoom', { roomId, playerName });
            currentRoomId = roomId;
            currentPlayerName = playerName;
            if (roomModal) {
                roomModal.style.display = "none";
            }

            safeTextUpdate(playerNameDisplay, `${playerName}:`);
            safeTextUpdate(opponentNameDisplay, `Opponent: Waiting...`);
            safeTextUpdate(resultDisplay, "Waiting for your friend...");
        });
    }

    if (copyLinkBtn && roomLinkInput) {
        copyLinkBtn.addEventListener("click", () => {
            roomLinkInput.select();
            roomLinkInput.setSelectionRange(0, 99999); // For mobile devices
            navigator.clipboard.writeText(roomLinkInput.value).then(() => {
                copyLinkBtn.textContent = "Copied!";
                setTimeout(() => {
                    copyLinkBtn.innerHTML = "Copy";
                }, 2000);
            }).catch(err => {
                // Fallback for older browsers
                document.execCommand("copy");
                copyLinkBtn.textContent = "Copied!";
                setTimeout(() => {
                    copyLinkBtn.textContent = "Copy";
                }, 2000);
            });
        });
    }

    // Socket.IO event listeners
    socket.on('playerJoined', (data) => {
        if (data && data.players && data.players.length === 2) {
            const opponentName = data.players.find(p => p !== currentPlayerName);
            if (opponentName) {
                safeTextUpdate(opponentNameDisplay, `Opponent: ${opponentName}`);
            }
        }
        safeTextUpdate(resultDisplay, data.message || "Player joined!");
    });

    socket.on('startGame', (data) => {
        safeTextUpdate(resultDisplay, "Game started! Make your choice.");
        toggleChoices(true);
        if (playerChoiceImg) playerChoiceImg.classList.remove("shake");
        if (opponentChoiceImg) opponentChoiceImg.classList.remove("shake");
    });

    socket.on('roomFull', (data) => {
        alert(data.message || "Room is full!");
        if (roomModal) {
            roomModal.style.display = "flex";
        }
    });

    socket.on('playerLeft', (data) => {
        safeTextUpdate(resultDisplay, data.message || "Player left the room.");
        safeTextUpdate(opponentNameDisplay, "Opponent: Disconnected");
        toggleChoices(false);
        gameMode = 'bot';
        currentRoomId = null;
        currentPlayerName = '';
    });

    socket.on('gameResult', (data) => {
        if (!data || !data.player1 || !data.player2) return;

        if (playerChoiceImg) playerChoiceImg.classList.add("shake");
        if (opponentChoiceImg) opponentChoiceImg.classList.add("shake");

        setTimeout(() => {
            // Determine which player is which based on currentPlayerName
            let myChoice, opponentChoice;
            let myName = currentPlayerName;
            if (data.player1.name === myName) {
                myChoice = data.player1.choice;
                opponentChoice = data.player2.choice;
            } else {
                myChoice = data.player2.choice;
                opponentChoice = data.player1.choice;
            }

            safeImageUpdate(playerChoiceImg, `asset/${myChoice}.png`);
            safeImageUpdate(opponentChoiceImg, `asset/${opponentChoice}.png`);
            if (playerChoiceImg) playerChoiceImg.classList.remove("shake");
            if (opponentChoiceImg) opponentChoiceImg.classList.remove("shake");

            safeTextUpdate(resultDisplay, data.result);

            // Improved score update: Explicitly check for my win (more robust than string matching)
            const isMyWin = data.result.includes("wins!") && (
                (data.player1.name === myName && data.player1.name === data.result.split(" ")[0]) ||
                (data.player2.name === myName && data.player2.name === data.result.split(" ")[0])
            );
            if (isMyWin) {
                playerScore++;
            } else if (data.result.includes("wins!") && data.result !== "It's a tie!") {
                opponentScore++;
            }
            // Ties do nothing

            safeTextUpdate(playerScoreDisplay, playerScore.toString());
            safeTextUpdate(opponentScoreDisplay, opponentScore.toString());
            round++;
            safeTextUpdate(roundDisplay, `Round ${round}`);
            toggleChoices(true); // Re-enable for next round
        }, 1500);
    });

    // REMOVED ERRONEOUS BLOCK: The following server-side code was misplaced and caused "io is not defined"
    // io.on('connection', ...)  <-- Deleted this entire block

    // NEW: Handle leaveRoom confirmation from server (optional, for cleanup)
    socket.on('leftRoom', (data) => {
        console.log('Left room:', data);
        currentRoomId = null;
    });

    // Error handling for socket events
    socket.on('connect_error', (error) => {
        console.error('Connection error:', error);
        safeTextUpdate(resultDisplay, "Connection error. Please refresh the page.");
    });

    socket.on('disconnect', () => {
        console.log('Disconnected from server');
        safeTextUpdate(resultDisplay, "Disconnected from server. Please refresh the page.");
    });
});