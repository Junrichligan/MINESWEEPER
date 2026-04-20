// App.tsx
import React, { useCallback, useState } from 'react';
import {
    Alert,
    Dimensions,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { GestureHandlerRootView, LongPressGestureHandler, State } from 'react-native-gesture-handler';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DEFAULT_ROWS = 8;
const DEFAULT_COLS = 8;
const DEFAULT_BOMB_COUNT = 10;
const MAX_BOMBS = 100;

// Cell states: hidden, revealed, flagged
type CellState = 'hidden' | 'revealed' | 'flagged';

interface Cell {
  isBomb: boolean;
  neighborBombs: number;
  state: CellState;
}

const App: React.FC = () => {
  const [board, setBoard] = useState<Cell[][]>([]);
  const [rows, setRows] = useState<string>(DEFAULT_ROWS.toString());
  const [cols, setCols] = useState<string>(DEFAULT_COLS.toString());
  const [bombCount, setBombCount] = useState<string>(DEFAULT_BOMB_COUNT.toString());
  const [actualRows, setActualRows] = useState<number>(DEFAULT_ROWS);
  const [actualCols, setActualCols] = useState<number>(DEFAULT_COLS);
  const [actualBombs, setActualBombs] = useState<number>(DEFAULT_BOMB_COUNT);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [gameWon, setGameWon] = useState<boolean>(false);
  const [flagsPlaced, setFlagsPlaced] = useState<number>(0);

  // Strategy: Generate board with bomb placement first, then calculate numbers
  // This ensures each cell knows its bomb neighbors efficiently in O(n*m) time
  const generateBoard = useCallback((numRows: number, numCols: number, bombs: number) => {
    // Validate bomb count
    const maxBombs = numRows * numCols - 1;
    const validBombs = Math.min(bombs, maxBombs);
    
    if (validBombs !== bombs) {
      Alert.alert('Warning', `Maximum bombs for ${numRows}x${numCols} grid is ${maxBombs}. Adjusting to ${maxBombs}.`);
      setBombCount(maxBombs.toString());
      setActualBombs(maxBombs);
    }

    // Step 1: Create empty board
    const newBoard: Cell[][] = Array(numRows).fill(null).map(() =>
      Array(numCols).fill(null).map(() => ({
        isBomb: false,
        neighborBombs: 0,
        state: 'hidden',
      }))
    );

    // Step 2: Randomly place bombs
    let bombsPlaced = 0;
    const targetBombs = Math.min(bombs, numRows * numCols - 1);
    while (bombsPlaced < targetBombs) {
      const row = Math.floor(Math.random() * numRows);
      const col = Math.floor(Math.random() * numCols);
      if (!newBoard[row][col].isBomb) {
        newBoard[row][col].isBomb = true;
        bombsPlaced++;
      }
    }

    // Step 3: Calculate neighbor bomb counts for each cell
    for (let i = 0; i < numRows; i++) {
      for (let j = 0; j < numCols; j++) {
        if (newBoard[i][j].isBomb) continue;
        let count = 0;
        // Check all 8 neighbors
        for (let di = -1; di <= 1; di++) {
          for (let dj = -1; dj <= 1; dj++) {
            if (di === 0 && dj === 0) continue;
            const ni = i + di;
            const nj = j + dj;
            if (ni >= 0 && ni < numRows && nj >= 0 && nj < numCols && newBoard[ni][nj].isBomb) {
              count++;
            }
          }
        }
        newBoard[i][j].neighborBombs = count;
      }
    }

    setBoard(newBoard);
    setGameOver(false);
    setGameWon(false);
    setFlagsPlaced(0);
  }, []);

  // Flood fill to reveal empty areas (cells with 0 neighbor bombs)
  const revealEmptyArea = (board: Cell[][], row: number, col: number, visited: boolean[][], numRows: number, numCols: number) => {
    if (row < 0 || row >= numRows || col < 0 || col >= numCols) return;
    if (visited[row][col]) return;
    if (board[row][col].state === 'revealed') return;
    if (board[row][col].state === 'flagged') return;

    visited[row][col] = true;
    board[row][col].state = 'revealed';

    if (board[row][col].neighborBombs === 0 && !board[row][col].isBomb) {
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          if (di === 0 && dj === 0) continue;
          revealEmptyArea(board, row + di, col + dj, visited, numRows, numCols);
        }
      }
    }
  };

  const handleCellPress = (row: number, col: number) => {
    if (gameOver || gameWon) return;
    if (!board.length) return;

    const newBoard = [...board];
    const cell = newBoard[row][col];

    if (cell.state === 'revealed' || cell.state === 'flagged') return;

    if (cell.isBomb) {
      // Game over - reveal all bombs
      for (let i = 0; i < actualRows; i++) {
        for (let j = 0; j < actualCols; j++) {
          if (newBoard[i][j].isBomb) {
            newBoard[i][j].state = 'revealed';
          }
        }
      }
      setBoard(newBoard);
      setGameOver(true);
      return;
    }

    // Reveal cell
    const visited: boolean[][] = Array(actualRows).fill(null).map(() => Array(actualCols).fill(false));
    revealEmptyArea(newBoard, row, col, visited, actualRows, actualCols);
    setBoard([...newBoard]);

    // Check win condition: all non-bomb cells revealed
    let allSafeRevealed = true;
    for (let i = 0; i < actualRows; i++) {
      for (let j = 0; j < actualCols; j++) {
        if (!newBoard[i][j].isBomb && newBoard[i][j].state !== 'revealed') {
          allSafeRevealed = false;
          break;
        }
      }
    }
    if (allSafeRevealed) {
      setGameWon(true);
    }
  };

  const handleLongPress = (row: number, col: number) => {
    if (gameOver || gameWon) return;
    if (!board.length) return;

    const newBoard = [...board];
    const cell = newBoard[row][col];

    if (cell.state === 'revealed') return;

    if (cell.state === 'hidden') {
      cell.state = 'flagged';
      setFlagsPlaced(flagsPlaced + 1);
    } else if (cell.state === 'flagged') {
      cell.state = 'hidden';
      setFlagsPlaced(flagsPlaced - 1);
    }

    setBoard(newBoard);
  };

  const startNewGame = () => {
    const numRows = parseInt(rows, 10);
    const numCols = parseInt(cols, 10);
    const bombs = parseInt(bombCount, 10);

    // Validate inputs
    if (isNaN(numRows) || numRows < 1) {
      Alert.alert('Invalid Input', 'Number of rows must be at least 1');
      return;
    }
    if (isNaN(numCols) || numCols < 1) {
      Alert.alert('Invalid Input', 'Number of columns must be at least 1');
      return;
    }
    if (isNaN(bombs) || bombs < 1) {
      Alert.alert('Invalid Input', 'Number of bombs must be at least 1');
      return;
    }

    const maxRows = 12;
    const maxCols = 12;
    if (numRows > maxRows) {
      Alert.alert('Invalid Input', `Maximum rows is ${maxRows}`);
      return;
    }
    if (numCols > maxCols) {
      Alert.alert('Invalid Input', `Maximum columns is ${maxCols}`);
      return;
    }

    const maxPossibleBombs = numRows * numCols - 1;
    if (bombs > maxPossibleBombs) {
      Alert.alert('Invalid Input', `Maximum bombs for ${numRows}x${numCols} grid is ${maxPossibleBombs}`);
      return;
    }

    setActualRows(numRows);
    setActualCols(numCols);
    setActualBombs(bombs);
    generateBoard(numRows, numCols, bombs);
  };

  // Initialize board on mount
  React.useEffect(() => {
    generateBoard(DEFAULT_ROWS, DEFAULT_COLS, DEFAULT_BOMB_COUNT);
  }, []);

  // Make cells responsive but ensure the whole grid is visible
  const maxCellSize = 60;
  const minCellSize = 35;
  const calculatedCellSize = Math.min(SCREEN_WIDTH / actualCols, maxCellSize);
  const cellSize = Math.max(calculatedCellSize, minCellSize);

  const renderCell = (row: number, col: number) => {
    const cell = board[row]?.[col];
    if (!cell) return null;

    let content = '';
    let backgroundColor = '#1f2937';
    let textColor = '#fff';

    if (cell.state === 'revealed') {
      backgroundColor = '#f8fafc';
      textColor = '#0f172a';
      if (cell.isBomb) {
        content = '💣';
      } else if (cell.neighborBombs > 0) {
        content = cell.neighborBombs.toString();
        // Color coding for numbers
        const colors: { [key: string]: string } = {
          '1': '#2563eb',
          '2': '#16a34a',
          '3': '#ea580c',
          '4': '#9333ea',
          '5': '#ef4444',
          '6': '#14b8a6',
          '7': '#0f172a',
          '8': '#475569',
        };
        textColor = colors[content] || '#0f172a';
      }
    } else if (cell.state === 'flagged') {
      content = '🚩';
      backgroundColor = '#f59e0b';
      textColor = '#0f172a';
    }

    return (
      <LongPressGestureHandler
        key={`${row}-${col}`}
        onHandlerStateChange={({ nativeEvent }) => {
          if (nativeEvent.state === State.ACTIVE) {
            handleLongPress(row, col);
          }
        }}
        minDurationMs={500}
      >
        <TouchableOpacity
          style={[styles.cell, { width: cellSize, height: cellSize }]}
          onPress={() => handleCellPress(row, col)}
          activeOpacity={0.7}
        >
          <View style={[styles.cellInner, { backgroundColor }]}>
            <Text style={[styles.cellText, { color: textColor, fontSize: cellSize * 0.45 }]}>
              {content}
            </Text>
          </View>
        </TouchableOpacity>
      </LongPressGestureHandler>
    );
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <SafeAreaView style={styles.safeArea}>
          <ScrollView 
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>💣 Minesweeper</Text>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>
                    {gameWon ? 'VICTORY' : gameOver ? 'GAME OVER' : 'READY'}
                  </Text>
                </View>
              </View>
              <Text style={styles.subtitle}>
                Tap a cell to reveal it. Long press to place a flag. Clear the field without touching a bomb.
              </Text>

            </View>



            {board.length > 0 && (
              <View style={styles.boardSection}>
                <Text style={styles.boardTitle}>Game Board</Text>
                <ScrollView 
                  horizontal={true}
                  showsHorizontalScrollIndicator={true}
                  contentContainerStyle={styles.boardHorizontalContainer}
                >
                  <View style={styles.boardWrapper}>
                    <View style={[styles.board, { padding: 2 }]}>
                    {board.map((row, i) => (
                      <View key={i} style={styles.row}>
                        {row.map((_, j) => renderCell(i, j))}
                      </View>
                    ))}
                    </View>
                  </View>
                </ScrollView>
                {(gameOver || gameWon) && (
                  <View style={styles.boardOverlay}>
                    <View style={styles.popupCard}>
                      <Text style={styles.popupTitle}>{gameWon ? '🎉 You Win!' : '💥 Game Over'}</Text>
                      <Text style={styles.popupText}>
                        {gameWon ? 'Congratulations! You cleared the board.' : 'You hit a bomb. Try again!'}
                      </Text>
                      <TouchableOpacity style={styles.popupButton} onPress={startNewGame}>
                        <Text style={styles.popupButtonText}>New Game</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            <View style={styles.controlCard}>
              <Text style={styles.sectionTitle}>Game Settings</Text>
              <View style={styles.inputRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Rows</Text>
                  <TextInput
                    style={styles.input}
                    value={rows}
                    onChangeText={setRows}
                    keyboardType="number-pad"
                    placeholder="8"
                    placeholderTextColor="#94a3b8"
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Cols</Text>
                  <TextInput
                    style={styles.input}
                    value={cols}
                    onChangeText={setCols}
                    keyboardType="number-pad"
                    placeholder="8"
                    placeholderTextColor="#94a3b8"
                  />
                </View>
                <View style={styles.inputGroupLast}>
                  <Text style={styles.inputLabel}>Bombs</Text>
                  <TextInput
                    style={styles.input}
                    value={bombCount}
                    onChangeText={setBombCount}
                    keyboardType="number-pad"
                    placeholder="10"
                    placeholderTextColor="#94a3b8"
                  />
                </View>
              </View>
              <TouchableOpacity style={styles.startButton} onPress={startNewGame}>
                <Text style={styles.startButtonText}>🎮 New Board</Text>
              </TouchableOpacity>
              <Text style={styles.controlHint}>Max grid size is 12×12. Bombs must be less than total cells.</Text>
            </View>

            <View style={styles.stats}>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Grid</Text>
                <Text style={styles.statValue}>{actualRows}×{actualCols}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Bombs</Text>
                <Text style={styles.statValue}>{actualBombs}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Flags</Text>
                <Text style={styles.statValue}>{flagsPlaced}</Text>
              </View>
            </View>


            {(gameOver || gameWon) && (
              <View style={styles.status}>
                <Text style={[styles.statusText, gameWon && styles.wonText]}>
                  {gameWon ? '🎉 You Win!' : '💥 Game Over'}
                </Text>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </GestureHandlerRootView>
  );
};
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b1220',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  header: {
    padding: 16,
    paddingBottom: 22,
    backgroundColor: '#0f172a',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#f8fafc',
  },
  statusPill: {
    backgroundColor: '#2563eb',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  statusPillText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
    letterSpacing: 0.4,
  },
  subtitle: {
    color: '#cbd5e1',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  controlCard: {
    backgroundColor: '#111827',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#17243f',
    padding: 16,
    marginBottom: 18,
  },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 14,
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  inputGroup: {
    flex: 1,
    marginRight: 10,
  },
  inputGroupLast: {
    flex: 1,
  },
  inputLabel: {
    color: '#94a3b8',
    fontSize: 13,
    marginBottom: 6,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#1f2937',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  startButton: {
    backgroundColor: '#22c55e',
    paddingVertical: 14,
    borderRadius: 18,
    alignItems: 'center',
    marginTop: 4,
  },
  startButtonText: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 16,
  },
  controlHint: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBox: {
    flex: 1,
    backgroundColor: '#111827',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 18,
    marginHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#17243f',
  },
  statLabel: {
    color: '#94a3b8',
    fontSize: 12,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
  },
  boardHorizontalContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  boardSection: {
    paddingHorizontal: 16,
    marginTop: 10,
    alignItems: 'center',
    position: 'relative',
  },
  boardTitle: {
    color: '#e2e8f0',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  boardWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  popupCard: {
    backgroundColor: '#111827',
    padding: 24,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#334155',
    width: '90%',
    maxWidth: 320,
    alignItems: 'center',
  },
  popupTitle: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  popupText: {
    color: '#cbd5e1',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 18,
  },
  popupButton: {
    backgroundColor: '#22c55e',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 16,
  },
  popupButtonText: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 16,
  },
  board: {
    alignSelf: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 4,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  cellInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  cellText: {
    fontWeight: '800',
  },
  status: {
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 30,
    marginTop: 18,
    marginBottom: 10,
  },
  statusText: {
    color: '#fb7185',
    fontSize: 18,
    fontWeight: '800',
  },
  wonText: {
    color: '#22c55e',
  },
});

export default App;