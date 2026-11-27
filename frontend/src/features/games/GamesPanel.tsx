import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  RotateCcw,
  Sparkles,
  Play,
  PartyPopper,
  Zap,
  Grid,
  Palette,
  Send,
  Clock,
  Swords,
} from 'lucide-react';
import { getSocket, initSocket } from '../../services/socket';
import { useAuthStore } from '../auth/authStore';

interface GamesPanelProps {
  roomId: string;
  partnerName: string;
}

/* ─────────────────────────────────────────────────────────────────────────
   MEMORY MATCH DATA
───────────────────────────────────────────────────────────────────────── */
const MEMORY_ICONS = ['💖', '🌹', '🍿', '🎸', '☕', '✈️', '🦄', '💎'];

interface MemoryCard {
  id: number;
  icon: string;
  isFlipped: boolean;
  isMatched: boolean;
}

const generateMemoryDeck = (): MemoryCard[] => {
  const deck: MemoryCard[] = [];
  const duplicated = [...MEMORY_ICONS, ...MEMORY_ICONS];
  // Shuffle
  for (let i = duplicated.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [duplicated[i], duplicated[j]] = [duplicated[j], duplicated[i]];
  }
  duplicated.forEach((icon, idx) => {
    deck.push({ id: idx, icon, isFlipped: false, isMatched: false });
  });
  return deck;
};

/* ─────────────────────────────────────────────────────────────────────────
   PICTIONARY WORDS
───────────────────────────────────────────────────────────────────────── */
const PICTIONARY_WORDS = [
  'Eiffel Tower',
  'Cup of Coffee',
  'Campfire',
  'Cat Cuddles',
  'Pizza Date',
  'Stargazing',
  'Sunset Beach',
  'Ferris Wheel',
  'Love Letter',
  'Headphones',
  'Diamond Ring',
  'Ice Cream Cone',
  'Teddy Bear',
  'Hot Air Balloon',
];

/* ─────────────────────────────────────────────────────────────────────────
   CONNECT 4 CHECKER
───────────────────────────────────────────────────────────────────────── */
const ROWS = 6;
const COLS = 7;

const checkConnect4Winner = (grid: (string | null)[][]) => {
  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      const val = grid[r][c];
      if (val && val === grid[r][c + 1] && val === grid[r][c + 2] && val === grid[r][c + 3]) {
        return { winner: val, line: [[r, c], [r, c + 1], [r, c + 2], [r, c + 3]] };
      }
    }
  }
  // Vertical
  for (let r = 0; r < ROWS - 3; r++) {
    for (let c = 0; c < COLS; c++) {
      const val = grid[r][c];
      if (val && val === grid[r + 1][c] && val === grid[r + 2][c] && val === grid[r + 3][c]) {
        return { winner: val, line: [[r, c], [r + 1, c], [r + 2, c], [r + 3, c]] };
      }
    }
  }
  // Diagonal Down-Right
  for (let r = 0; r < ROWS - 3; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      const val = grid[r][c];
      if (val && val === grid[r + 1][c + 1] && val === grid[r + 2][c + 2] && val === grid[r + 3][c + 3]) {
        return { winner: val, line: [[r, c], [r + 1, c + 1], [r + 2, c + 2], [r + 3, c + 3]] };
      }
    }
  }
  // Diagonal Up-Right
  for (let r = 3; r < ROWS; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      const val = grid[r][c];
      if (val && val === grid[r - 1][c + 1] && val === grid[r - 2][c + 2] && val === grid[r - 3][c + 3]) {
        return { winner: val, line: [[r, c], [r - 1, c + 1], [r - 2, c + 2], [r - 3, c + 3]] };
      }
    }
  }
  // Tie check
  if (grid.every((row) => row.every((cell) => cell !== null))) {
    return { winner: 'tie', line: [] };
  }
  return null;
};

export const GamesPanel: React.FC<GamesPanelProps> = ({ roomId, partnerName }) => {
  const { user } = useAuthStore();
  const [activeGame, setActiveGame] = useState<'pong' | 'connect4' | 'memory' | 'pictionary'>('pong');
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);

  const triggerCelebration = useCallback((msg: string) => {
    setCelebrationMsg(msg);
    setTimeout(() => setCelebrationMsg(null), 4000);
  }, []);

  const emitGameAction = useCallback(
    (gameType: string, actionType: string, payload: any) => {
      const socket = getSocket() || initSocket();
      if (socket?.connected) {
        socket.emit('game:action', {
          roomId,
          gameType,
          actionType,
          payload,
        });
      }
    },
    [roomId],
  );

  /* ─────────────────────────────────────────────────────────────────────────
     1. GLOW PONG (2-Player Real-time Canvas Arcade)
  ───────────────────────────────────────────────────────────────────────── */
  const pongCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pongRunning, setPongRunning] = useState(false);
  const [pongScore, setPongScore] = useState({ you: 0, partner: 0 });
  const [isPongHost, setIsPongHost] = useState(true);

  // Pong State Ref for 60fps loop
  const pongState = useRef({
    p1Y: 150, // Left paddle (You / Player 1)
    p2Y: 150, // Right paddle (Partner / Player 2)
    ballX: 300,
    ballY: 175,
    ballVx: 4,
    ballVy: 3,
    paddleHeight: 70,
    paddleWidth: 10,
    width: 600,
    height: 350,
  });

  const handleStartPong = () => {
    setPongRunning(true);
    emitGameAction('pong', 'start_game', { isHost: true });
  };

  const handleResetPong = () => {
    setPongScore({ you: 0, partner: 0 });
    pongState.current.ballX = 300;
    pongState.current.ballY = 175;
    pongState.current.ballVx = 4;
    pongState.current.ballVy = 3;
    setPongRunning(false);
    emitGameAction('pong', 'reset_game', {});
  };

  // Mouse / Touch / Keyboard move for Pong Paddle
  const handlePongMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = pongCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const scaledY = Math.max(
      35,
      Math.min(pongState.current.height - 35, (y / rect.height) * pongState.current.height),
    );

    if (isPongHost) {
      pongState.current.p1Y = scaledY;
      emitGameAction('pong', 'paddle_move', { p1Y: scaledY });
    } else {
      pongState.current.p2Y = scaledY;
      emitGameAction('pong', 'paddle_move', { p2Y: scaledY });
    }
  };

  const handlePongTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = pongCanvasRef.current;
    if (!canvas || !e.touches[0]) return;
    const rect = canvas.getBoundingClientRect();
    const y = e.touches[0].clientY - rect.top;
    const scaledY = Math.max(
      35,
      Math.min(pongState.current.height - 35, (y / rect.height) * pongState.current.height),
    );

    if (isPongHost) {
      pongState.current.p1Y = scaledY;
      emitGameAction('pong', 'paddle_move', { p1Y: scaledY });
    } else {
      pongState.current.p2Y = scaledY;
      emitGameAction('pong', 'paddle_move', { p2Y: scaledY });
    }
  };

  // Pong 60fps Animation Loop
  useEffect(() => {
    let animId: number;

    const render = () => {
      const canvas = pongCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const state = pongState.current;

      // Update physics if running and is host
      if (pongRunning && isPongHost) {
        state.ballX += state.ballVx;
        state.ballY += state.ballVy;

        // Top/Bottom wall bounce
        if (state.ballY - 8 <= 0 || state.ballY + 8 >= state.height) {
          state.ballVy = -state.ballVy;
        }

        // Left Paddle hit (P1)
        if (
          state.ballX - 8 <= 25 &&
          state.ballX - 8 >= 15 &&
          Math.abs(state.ballY - state.p1Y) <= state.paddleHeight / 2 + 5
        ) {
          state.ballVx = Math.abs(state.ballVx) + 0.15; // Speed up
          state.ballVy = (state.ballY - state.p1Y) * 0.2;
        }

        // Right Paddle hit (P2)
        if (
          state.ballX + 8 >= state.width - 25 &&
          state.ballX + 8 <= state.width - 15 &&
          Math.abs(state.ballY - state.p2Y) <= state.paddleHeight / 2 + 5
        ) {
          state.ballVx = -(Math.abs(state.ballVx) + 0.15);
          state.ballVy = (state.ballY - state.p2Y) * 0.2;
        }

        // Left wall miss -> Partner scores
        if (state.ballX < 0) {
          setPongScore((s) => {
            const next = { ...s, partner: s.partner + 1 };
            emitGameAction('pong', 'score_update', next);
            return next;
          });
          state.ballX = state.width / 2;
          state.ballY = state.height / 2;
          state.ballVx = 4;
          state.ballVy = (Math.random() - 0.5) * 4;
        }

        // Right wall miss -> You score
        if (state.ballX > state.width) {
          setPongScore((s) => {
            const next = { ...s, you: s.you + 1 };
            emitGameAction('pong', 'score_update', next);
            return next;
          });
          state.ballX = state.width / 2;
          state.ballY = state.height / 2;
          state.ballVx = -4;
          state.ballVy = (Math.random() - 0.5) * 4;
        }

        // Broadcast ball position every 3 frames for sync
        if (Math.random() < 0.35) {
          emitGameAction('pong', 'ball_sync', {
            x: state.ballX,
            y: state.ballY,
            vx: state.ballVx,
            vy: state.ballVy,
          });
        }
      }

      // Draw Field Background
      ctx.fillStyle = '#0F0818';
      ctx.fillRect(0, 0, state.width, state.height);

      // Center Dotted Line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(state.width / 2, 0);
      ctx.lineTo(state.width / 2, state.height);
      ctx.stroke();
      ctx.setLineDash([]);

      // Center Court Ring
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.15)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.width / 2, state.height / 2, 50, 0, Math.PI * 2);
      ctx.stroke();

      // Draw Paddle 1 (Rose Glow - You)
      ctx.shadowColor = '#F43F5E';
      ctx.shadowBlur = 15;
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.roundRect(
        15,
        state.p1Y - state.paddleHeight / 2,
        state.paddleWidth,
        state.paddleHeight,
        5,
      );
      ctx.fill();

      // Draw Paddle 2 (Violet Glow - Partner)
      ctx.shadowColor = '#A855F7';
      ctx.shadowBlur = 15;
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.roundRect(
        state.width - 25,
        state.p2Y - state.paddleHeight / 2,
        state.paddleWidth,
        state.paddleHeight,
        5,
      );
      ctx.fill();

      // Draw Ball with Glow Trail
      ctx.shadowColor = '#FBBF24';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(state.ballX, state.ballY, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0; // Reset shadow

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [pongRunning, isPongHost, emitGameAction]);

  /* ─────────────────────────────────────────────────────────────────────────
     2. CONNECT 4 STATE & LOGIC
  ───────────────────────────────────────────────────────────────────────── */
  const [c4Grid, setC4Grid] = useState<(string | null)[][]>(
    Array(ROWS)
      .fill(null)
      .map(() => Array(COLS).fill(null)),
  );
  const [c4Turn, setC4Turn] = useState<'rose' | 'violet'>('rose');
  const [c4Winner, setC4Winner] = useState<string | null>(null);
  const [c4WinningLine, setC4WinningLine] = useState<number[][]>([]);
  const [c4HoverCol, setC4HoverCol] = useState<number | null>(null);
  const [c4Score, setC4Score] = useState({ you: 0, partner: 0 });

  const handleC4Drop = (col: number) => {
    if (c4Winner) return;

    // Find lowest empty row in col
    let targetRow = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (!c4Grid[r][col]) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return; // Column full

    const nextGrid = c4Grid.map((row) => [...row]);
    nextGrid[targetRow][col] = c4Turn;
    const nextTurn = c4Turn === 'rose' ? 'violet' : 'rose';
    const result = checkConnect4Winner(nextGrid);

    setC4Grid(nextGrid);
    setC4Turn(nextTurn);

    if (result) {
      if (result.winner === 'tie') {
        setC4Winner('tie');
        triggerCelebration(`🤝 Connect 4 Tie Game!`);
      } else {
        setC4Winner(result.winner);
        setC4WinningLine(result.line);
        if (result.winner === 'rose') {
          setC4Score((s) => ({ ...s, you: s.you + 1 }));
          triggerCelebration(`🎉 Rose Hearts Won Connect 4!`);
        } else {
          setC4Score((s) => ({ ...s, partner: s.partner + 1 }));
          triggerCelebration(`🎉 Violet Stars Won Connect 4!`);
        }
      }
    }

    emitGameAction('connect4', 'drop_piece', {
      col,
      row: targetRow,
      grid: nextGrid,
      turn: nextTurn,
      result,
    });
  };

  const handleResetC4 = () => {
    const emptyGrid = Array(ROWS)
      .fill(null)
      .map(() => Array(COLS).fill(null));
    setC4Grid(emptyGrid);
    setC4Turn('rose');
    setC4Winner(null);
    setC4WinningLine([]);
    triggerCelebration(`Connect 4 board cleared! Let's play! 🔴`);
    emitGameAction('connect4', 'reset', {});
  };

  /* ─────────────────────────────────────────────────────────────────────────
     3. MEMORY MATCH FLIP DUEL
  ───────────────────────────────────────────────────────────────────────── */
  const [deck, setDeck] = useState<MemoryCard[]>(generateMemoryDeck);
  const [flippedCards, setFlippedCards] = useState<number[]>([]);
  const [memoryTurn, setMemoryTurn] = useState<'you' | 'partner'>('you');
  const [memoryScore, setMemoryScore] = useState({ you: 0, partner: 0 });

  const handleCardClick = (index: number) => {
    if (deck[index].isFlipped || deck[index].isMatched || flippedCards.length >= 2) return;

    const newDeck = [...deck];
    newDeck[index].isFlipped = true;
    setDeck(newDeck);

    const newFlipped = [...flippedCards, index];
    setFlippedCards(newFlipped);

    emitGameAction('memory', 'flip_card', { index });

    if (newFlipped.length === 2) {
      const [firstIdx, secondIdx] = newFlipped;
      const first = newDeck[firstIdx];
      const second = newDeck[secondIdx];

      if (first.icon === second.icon) {
        // Match!
        newDeck[firstIdx].isMatched = true;
        newDeck[secondIdx].isMatched = true;
        setDeck(newDeck);
        setFlippedCards([]);
        setMemoryScore((s) => ({ ...s, you: s.you + 1 }));
        triggerCelebration(`✨ Found a Match: ${first.icon}! (+1 Point)`);

        emitGameAction('memory', 'match_found', {
          firstIdx,
          secondIdx,
          icon: first.icon,
        });
      } else {
        // Mismatch: flip back after 900ms and switch turn
        setTimeout(() => {
          newDeck[firstIdx].isFlipped = false;
          newDeck[secondIdx].isFlipped = false;
          setDeck([...newDeck]);
          setFlippedCards([]);
          setMemoryTurn((t) => (t === 'you' ? 'partner' : 'you'));
          emitGameAction('memory', 'mismatch', { firstIdx, secondIdx });
        }, 900);
      }
    }
  };

  const handleResetMemory = () => {
    const newDeck = generateMemoryDeck();
    setDeck(newDeck);
    setFlippedCards([]);
    setMemoryTurn('you');
    setMemoryScore({ you: 0, partner: 0 });
    triggerCelebration('Memory Match Deck Reshuffled! 🃏');
    emitGameAction('memory', 'reset_deck', { deck: newDeck });
  };

  /* ─────────────────────────────────────────────────────────────────────────
     4. COUPLE PICTIONARY SPEED DRAW & GUESS
  ───────────────────────────────────────────────────────────────────────── */
  const pictCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [pictRole, setPictRole] = useState<'drawer' | 'guesser'>('drawer');
  const [secretWord, setSecretWord] = useState<string>(PICTIONARY_WORDS[0]);
  const [guessInput, setGuessInput] = useState<string>('');
  const [pictChat, setPictChat] = useState<Array<{ user: string; text: string; isCorrect?: boolean }>>([]);
  const [brushColor, setBrushColor] = useState<string>('#F43F5E');
  const [pictTimer, setPictTimer] = useState<number>(60);
  const [isWordGuessed, setIsWordGuessed] = useState<boolean>(false);

  // Timer countdown for Pictionary
  useEffect(() => {
    if (pictTimer <= 0 || isWordGuessed) return;
    const interval = setInterval(() => setPictTimer((t) => t - 1), 1000);
    return () => clearInterval(interval);
  }, [pictTimer, isWordGuessed]);

  const handleStartDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (pictRole !== 'drawer' || isWordGuessed) return;
    setIsDrawing(true);
    const canvas = pictCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleDrawMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || pictRole !== 'drawer' || isWordGuessed) return;
    const canvas = pictCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.strokeStyle = brushColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineTo(x, y);
    ctx.stroke();

    emitGameAction('pictionary', 'stroke', { x, y, color: brushColor });
  };

  const handleStopDraw = () => setIsDrawing(false);

  const handleClearPictCanvas = () => {
    const canvas = pictCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    emitGameAction('pictionary', 'clear', {});
  };

  const handleSendGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guessInput.trim()) return;

    const text = guessInput.trim();
    const isCorrect = text.toLowerCase() === secretWord.toLowerCase();

    setPictChat((prev) => [...prev, { user: user?.name || 'You', text, isCorrect }]);
    setGuessInput('');

    if (isCorrect) {
      setIsWordGuessed(true);
      triggerCelebration(`🎉 CORRECT GUESS! "${secretWord}" guessed by ${user?.name || 'You'}!`);
      emitGameAction('pictionary', 'correct_guess', { word: secretWord, guesser: user?.name });
    } else {
      emitGameAction('pictionary', 'guess_message', { text, username: user?.name });
    }
  };

  const handleNextPictionaryWord = () => {
    const random = PICTIONARY_WORDS[Math.floor(Math.random() * PICTIONARY_WORDS.length)];
    setSecretWord(random);
    setPictTimer(60);
    setIsWordGuessed(false);
    setPictChat([]);
    handleClearPictCanvas();

    // Swap roles
    const nextRole = pictRole === 'drawer' ? 'guesser' : 'drawer';
    setPictRole(nextRole);
    triggerCelebration(`New Word Picked! ${nextRole === 'drawer' ? 'Your turn to draw!' : `${partnerName} is drawing!`}`);

    emitGameAction('pictionary', 'new_round', {
      word: random,
      drawer: nextRole === 'drawer' ? user?.username : partnerName,
    });
  };

  /* ─────────────────────────────────────────────────────────────────────────
     GLOBAL SOCKET EVENT DISPATCHER FOR ALL ARCADE GAMES
  ───────────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    const socket = getSocket() || initSocket();

    const onSyncedAction = (data: {
      gameType: string;
      actionType: string;
      payload: any;
      fromUsername: string;
    }) => {
      // 1. PONG
      if (data.gameType === 'pong') {
        if (data.actionType === 'start_game') {
          setPongRunning(true);
          setIsPongHost(false); // Guest player
          triggerCelebration(`${data.fromUsername} started Glow Pong! 🏓`);
        } else if (data.actionType === 'paddle_move') {
          if (data.payload.p1Y !== undefined) pongState.current.p1Y = data.payload.p1Y;
          if (data.payload.p2Y !== undefined) pongState.current.p2Y = data.payload.p2Y;
        } else if (data.actionType === 'ball_sync') {
          pongState.current.ballX = data.payload.x;
          pongState.current.ballY = data.payload.y;
          pongState.current.ballVx = data.payload.vx;
          pongState.current.ballVy = data.payload.vy;
        } else if (data.actionType === 'score_update') {
          setPongScore({ you: data.payload.partner, partner: data.payload.you });
        } else if (data.actionType === 'reset_game') {
          setPongRunning(false);
          setPongScore({ you: 0, partner: 0 });
        }
      }

      // 2. CONNECT 4
      else if (data.gameType === 'connect4') {
        if (data.actionType === 'drop_piece') {
          setC4Grid(data.payload.grid);
          setC4Turn(data.payload.turn);
          if (data.payload.result) {
            setC4Winner(data.payload.result.winner);
            setC4WinningLine(data.payload.result.line);
            triggerCelebration(
              data.payload.result.winner === 'tie'
                ? `Connect 4 Tie Game!`
                : `🎉 ${data.payload.result.winner === 'rose' ? 'Rose Hearts' : 'Violet Stars'} Won!`,
            );
          }
        } else if (data.actionType === 'reset') {
          handleResetC4();
        }
      }

      // 3. MEMORY MATCH
      else if (data.gameType === 'memory') {
        if (data.actionType === 'flip_card') {
          setDeck((prev) => {
            const next = [...prev];
            if (next[data.payload.index]) next[data.payload.index].isFlipped = true;
            return next;
          });
        } else if (data.actionType === 'match_found') {
          setDeck((prev) => {
            const next = [...prev];
            next[data.payload.firstIdx].isMatched = true;
            next[data.payload.secondIdx].isMatched = true;
            return next;
          });
          setMemoryScore((s) => ({ ...s, partner: s.partner + 1 }));
          triggerCelebration(`✨ ${data.fromUsername} matched: ${data.payload.icon}!`);
        } else if (data.actionType === 'mismatch') {
          setTimeout(() => {
            setDeck((prev) => {
              const next = [...prev];
              if (next[data.payload.firstIdx]) next[data.payload.firstIdx].isFlipped = false;
              if (next[data.payload.secondIdx]) next[data.payload.secondIdx].isFlipped = false;
              return next;
            });
            setMemoryTurn((t) => (t === 'you' ? 'partner' : 'you'));
          }, 900);
        } else if (data.actionType === 'reset_deck') {
          setDeck(data.payload.deck);
          setMemoryScore({ you: 0, partner: 0 });
          setMemoryTurn('you');
        }
      }

      // 4. PICTIONARY
      else if (data.gameType === 'pictionary') {
        if (data.actionType === 'stroke') {
          const canvas = pictCanvasRef.current;
          if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.strokeStyle = data.payload.color;
              ctx.lineWidth = 4;
              ctx.lineCap = 'round';
              ctx.lineTo(data.payload.x, data.payload.y);
              ctx.stroke();
            }
          }
        } else if (data.actionType === 'clear') {
          const canvas = pictCanvasRef.current;
          if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx?.clearRect(0, 0, canvas.width, canvas.height);
          }
        } else if (data.actionType === 'guess_message') {
          setPictChat((prev) => [
            ...prev,
            { user: data.payload.username || partnerName, text: data.payload.text, isCorrect: false },
          ]);
        } else if (data.actionType === 'correct_guess') {
          setIsWordGuessed(true);
          setPictChat((prev) => [
            ...prev,
            { user: data.payload.guesser || partnerName, text: data.payload.word, isCorrect: true },
          ]);
          triggerCelebration(`🎉 ${data.payload.guesser} guessed the secret word "${data.payload.word}"!`);
        } else if (data.actionType === 'new_round') {
          setSecretWord(data.payload.word);
          setPictTimer(60);
          setIsWordGuessed(false);
          setPictChat([]);
          setPictRole(data.payload.drawer === user?.username ? 'drawer' : 'guesser');
          handleClearPictCanvas();
        }
      }
    };

    socket.on('game:synced_action', onSyncedAction);
    return () => {
      socket.off('game:synced_action', onSyncedAction);
    };
  }, [partnerName, user?.username, triggerCelebration]);

  return (
    <div className="flex flex-col h-full w-full max-w-5xl mx-auto rounded-3xl bg-[#120B18]/95 border border-white/5 shadow-2xl backdrop-blur-xl overflow-hidden relative p-4 lg:p-6 space-y-4">
      {/* ─── Celebration Banner ──────────────────────────────────────── */}
      {celebrationMsg && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 bg-gradient-to-r from-rose-500/90 via-pink-500/90 to-purple-600/90 text-white px-5 py-2.5 rounded-full shadow-2xl backdrop-blur-md flex items-center gap-2 text-xs font-semibold animate-in slide-in-from-top-4 fade-in duration-300 border border-white/20">
          <PartyPopper className="w-4 h-4 text-amber-200 animate-bounce" />
          <span>{celebrationMsg}</span>
        </div>
      )}

      {/* ─── Arcade Header & Game Selector ───────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500/20 to-purple-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-white tracking-wide">
                Real-Time Couple Arcade
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                60 FPS Live Sync
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Interactive 2-player multiplayer games with {partnerName}
            </p>
          </div>
        </div>

        {/* 4 Real-Time Action Games */}
        <div className="flex items-center gap-1.5 bg-[#191024] p-1 rounded-2xl border border-white/5 overflow-x-auto max-w-full">
          {[
            { id: 'pong', label: 'Glow Pong 🏓', icon: Zap },
            { id: 'connect4', label: 'Connect 4 🔴', icon: Grid },
            { id: 'memory', label: 'Card Duel 🃏', icon: Sparkles },
            { id: 'pictionary', label: 'Draw & Guess 🎨', icon: Palette },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeGame === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveGame(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md shadow-rose-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── 1. GLOW PONG ARCADE ─────────────────────────────────────── */}
      {activeGame === 'pong' && (
        <div className="flex-1 flex flex-col items-center justify-between space-y-3">
          {/* Score & Controls Bar */}
          <div className="flex items-center justify-between w-full max-w-2xl bg-[#191024] px-6 py-2.5 rounded-2xl border border-white/5 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-rose-500 shadow-rose-500/50 shadow-md" />
              <span className="font-semibold text-white">You:</span>
              <span className="font-mono font-bold text-rose-400 text-base">{pongScore.you}</span>
            </div>
            <div className="flex items-center gap-3">
              {!pongRunning ? (
                <button
                  onClick={handleStartPong}
                  className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold transition-all shadow-md shadow-emerald-500/30 flex items-center gap-1.5 active:scale-95"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Start Match</span>
                </button>
              ) : (
                <button
                  onClick={handleResetPong}
                  className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 font-medium transition-all flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-purple-400 text-base">{pongScore.partner}</span>
              <span className="font-semibold text-white">: {partnerName}</span>
              <span className="w-3 h-3 rounded-full bg-purple-500 shadow-purple-500/50 shadow-md" />
            </div>
          </div>

          {/* Interactive HTML5 Canvas Court */}
          <div className="relative w-full max-w-2xl aspect-[600/350] rounded-3xl overflow-hidden border border-rose-500/30 shadow-2xl bg-[#0F0818]">
            <canvas
              ref={pongCanvasRef}
              width={600}
              height={350}
              onMouseMove={handlePongMouseMove}
              onTouchMove={handlePongTouchMove}
              className="w-full h-full cursor-ns-resize touch-none"
            />
            {!pongRunning && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3">
                <Zap className="w-10 h-10 text-amber-400 animate-pulse" />
                <p className="text-sm font-bold text-white">Glow Pong 2-Player Battle</p>
                <p className="text-xs text-slate-400">Move your mouse or finger to control paddle</p>
                <button
                  onClick={handleStartPong}
                  className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 text-white text-xs font-bold shadow-lg shadow-rose-500/40 transform hover:scale-105 active:scale-95 transition-all"
                >
                  Serve Ball & Play
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── 2. CONNECT FOUR BATTLE ─────────────────────────────────── */}
      {activeGame === 'connect4' && (
        <div className="flex-1 flex flex-col items-center justify-between space-y-3">
          {/* Turn & Score Header */}
          <div className="flex items-center justify-between w-full max-w-md bg-[#191024] px-5 py-2 rounded-2xl border border-white/5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-500" />
              <span className="text-white font-medium">You: {c4Score.you}</span>
            </div>
            <div className="font-semibold text-slate-300">
              {c4Winner ? (
                <span className="text-emerald-400 font-bold animate-pulse">
                  {c4Winner === 'tie' ? 'Tie Match!' : `${c4Winner === 'rose' ? 'You' : partnerName} Won! 🎉`}
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  Turn:
                  <span className={c4Turn === 'rose' ? 'text-rose-400 font-bold' : 'text-purple-400 font-bold'}>
                    {c4Turn === 'rose' ? '❤️ Rose' : '💜 Violet'}
                  </span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-white font-medium">{partnerName}: {c4Score.partner}</span>
              <span className="w-3 h-3 rounded-full bg-purple-500" />
            </div>
          </div>

          {/* 7x6 Connect 4 Grid */}
          <div className="p-4 rounded-3xl bg-[#1C1226] border border-white/10 shadow-2xl flex flex-col gap-2">
            {/* Column Drop Buttons Header */}
            <div className="grid grid-cols-7 gap-2">
              {Array(COLS)
                .fill(null)
                .map((_, colIdx) => (
                  <button
                    key={colIdx}
                    onClick={() => handleC4Drop(colIdx)}
                    onMouseEnter={() => setC4HoverCol(colIdx)}
                    onMouseLeave={() => setC4HoverCol(null)}
                    disabled={!!c4Winner}
                    className="h-6 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-[10px] text-slate-400 hover:text-white flex items-center justify-center transition-all active:scale-90"
                  >
                    ↓
                  </button>
                ))}
            </div>

            {/* Cells */}
            <div className="grid grid-cols-7 gap-2">
              {c4Grid.map((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const isWinCell = c4WinningLine.some(([wr, wc]) => wr === rIdx && wc === cIdx);
                  return (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      onClick={() => handleC4Drop(cIdx)}
                      className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
                        isWinCell
                          ? 'bg-emerald-500 border-white shadow-lg shadow-emerald-500/60 animate-bounce'
                          : cell === 'rose'
                          ? 'bg-gradient-to-tr from-rose-600 to-pink-500 border-rose-400 shadow-md shadow-rose-500/40 animate-in zoom-in-75'
                          : cell === 'violet'
                          ? 'bg-gradient-to-tr from-purple-600 to-indigo-500 border-purple-400 shadow-md shadow-purple-500/40 animate-in zoom-in-75'
                          : c4HoverCol === cIdx && !c4Winner
                          ? 'bg-white/10 border-white/20'
                          : 'bg-[#100918] border-white/5 hover:border-white/20'
                      }`}
                    >
                      {cell === 'rose' && <span className="text-sm">❤️</span>}
                      {cell === 'violet' && <span className="text-sm">💜</span>}
                    </div>
                  );
                }),
              )}
            </div>
          </div>

          <button
            onClick={handleResetC4}
            className="px-5 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/10 transition-all flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear & Play Again</span>
          </button>
        </div>
      )}

      {/* ─── 3. MEMORY MATCH FLIP DUEL ──────────────────────────────── */}
      {activeGame === 'memory' && (
        <div className="flex-1 flex flex-col items-center justify-between space-y-3">
          {/* Score Header */}
          <div className="flex items-center justify-between w-full max-w-md bg-[#191024] px-5 py-2 rounded-2xl border border-white/5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-rose-400 font-bold">You: {memoryScore.you} Pairs</span>
            </div>
            <div className="font-semibold text-slate-300">
              Turn: <span className="text-white font-bold">{memoryTurn === 'you' ? 'Your Turn' : `${partnerName}'s Turn`}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-purple-400 font-bold">{partnerName}: {memoryScore.partner} Pairs</span>
            </div>
          </div>

          {/* 4x4 Grid Cards */}
          <div className="grid grid-cols-4 gap-3 p-4 rounded-3xl bg-[#1C1226] border border-white/10 shadow-2xl">
            {deck.map((card, idx) => (
              <button
                key={card.id}
                onClick={() => handleCardClick(idx)}
                disabled={card.isFlipped || card.isMatched}
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-2xl font-bold transition-all transform duration-300 active:scale-95 ${
                  card.isMatched
                    ? 'bg-emerald-500/20 border border-emerald-500/40 shadow-sm opacity-80'
                    : card.isFlipped
                    ? 'bg-gradient-to-tr from-rose-500 to-pink-500 border border-rose-400 shadow-md shadow-rose-500/30'
                    : 'bg-[#12081C] border border-white/10 hover:border-rose-500/40 hover:scale-105'
                }`}
              >
                {card.isFlipped || card.isMatched ? card.icon : '✨'}
              </button>
            ))}
          </div>

          <button
            onClick={handleResetMemory}
            className="px-5 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/10 transition-all flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Shuffle & New Deck</span>
          </button>
        </div>
      )}

      {/* ─── 4. PICTIONARY SPEED DRAW & GUESS ───────────────────────── */}
      {activeGame === 'pictionary' && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-3 h-full overflow-hidden">
          {/* Left Canvas Area (2 Columns) */}
          <div className="lg:col-span-2 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between bg-[#191024] px-4 py-2 rounded-2xl border border-white/5 text-xs">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-semibold uppercase text-[10px]">
                  {pictRole === 'drawer' ? 'You are Drawing' : `${partnerName} is Drawing`}
                </span>
                {pictRole === 'drawer' && (
                  <span className="font-bold text-white">
                    Word: <span className="text-amber-400 font-serif text-sm">{secretWord}</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-rose-300">
                <Clock className="w-3.5 h-3.5" />
                <span>{pictTimer}s</span>
              </div>
            </div>

            {/* Drawing Canvas */}
            <div className="relative w-full aspect-[4/3] rounded-3xl overflow-hidden border border-white/10 bg-[#0A0512] shadow-2xl">
              <canvas
                ref={pictCanvasRef}
                width={500}
                height={350}
                onMouseDown={handleStartDraw}
                onMouseMove={handleDrawMove}
                onMouseUp={handleStopDraw}
                onMouseLeave={handleStopDraw}
                className={`w-full h-full ${pictRole === 'drawer' ? 'cursor-crosshair' : 'cursor-default'}`}
              />
              {isWordGuessed && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                  <PartyPopper className="w-10 h-10 text-emerald-400 animate-bounce" />
                  <p className="text-base font-bold text-white">Word Guessed Correctly!</p>
                  <button
                    onClick={handleNextPictionaryWord}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-white font-bold text-xs shadow-md"
                  >
                    Next Round
                  </button>
                </div>
              )}
            </div>

            {/* Drawer Tools */}
            {pictRole === 'drawer' && (
              <div className="flex items-center justify-between bg-[#191024] p-2 rounded-2xl border border-white/5">
                <div className="flex items-center gap-1.5">
                  {['#F43F5E', '#A855F7', '#3B82F6', '#10B981', '#F59E0B', '#FFFFFF'].map((c) => (
                    <button
                      key={c}
                      onClick={() => setBrushColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full border ${brushColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleClearPictCanvas}
                    className="px-3 py-1 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300"
                  >
                    Clear
                  </button>
                  <button
                    onClick={handleNextPictionaryWord}
                    className="px-3 py-1 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold shadow-sm"
                  >
                    Skip / Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Live Guesses Chat */}
          <div className="flex flex-col justify-between bg-[#191024] border border-white/5 rounded-3xl p-3 h-full space-y-2">
            <h4 className="text-xs font-semibold text-white px-1">Live Guesses</h4>

            <div className="flex-1 overflow-y-auto space-y-1.5 p-1 min-h-[140px] max-h-[220px]">
              {pictChat.length === 0 ? (
                <p className="text-[11px] text-slate-500 text-center py-6">Type guesses below!</p>
              ) : (
                pictChat.map((msg, i) => (
                  <div
                    key={i}
                    className={`p-2 rounded-xl text-xs ${
                      msg.isCorrect
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    <span className="font-semibold text-white">{msg.user}: </span>
                    <span>{msg.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendGuess} className="flex items-center gap-1.5">
              <input
                type="text"
                value={guessInput}
                onChange={(e) => setGuessInput(e.target.value)}
                disabled={isWordGuessed}
                placeholder="Type your guess..."
                className="flex-1 bg-[#120B18] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500/50"
              />
              <button
                type="submit"
                disabled={!guessInput.trim() || isWordGuessed}
                className="p-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-bold disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
