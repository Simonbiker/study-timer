import { useState, useRef, useCallback, useEffect } from 'react';

export type TimerState = 'idle' | 'study_timing' | 'study_paused' | 'break_timing' | 'break_paused' | 'completed';

export function usePomodoroTimer() {
      // State variables to manage the timer's behavior and display

      const [timerState, setTimerState] = useState<'idle' | 'study_timing' | 'study_paused' | 'break_timing' | 'break_paused' | 'completed'>('idle');
      const [currentPhaseElapsedTime, setCurrentPhaseElapsedTime] = useState<number>(0); // Elapsed time in current phase (always counts up)
      const [baseStudyDuration, setBaseStudyDuration] = useState<number>(0); // Duration of the very first recorded study time
      const [currentBreakDurationTarget, setCurrentBreakDurationTarget] = useState<number>(0); // Target duration for the current break
      const [currentRound, setCurrentRound] = useState<number>(1); // Current study/break round number
      const [recordedTimes, setRecordedTimes] = useState<{ type: string; duration: number }[]>([]); // List of recorded study times
      const [messageBoxVisible, setMessageBoxVisible] = useState<boolean>(false); // Controls visibility of the custom message box
      const [messageBoxText, setMessageBoxText] = useState<string>(''); // Text content for the custom message box
      const [selectedBreakFactor, setSelectedBreakFactor] = useState<number>(0.5); // State for break percentage (0.5 for 50%)

      // Refs to hold mutable values that don't trigger re-renders, like interval IDs
      const timerIntervalRef = useRef<number | null>(null);
      const lastTickTimeRef = useRef<number>(performance.now()); // Tracks the last time the timer updated for accurate elapsed time calculation
      
      // Constant for the total number of study rounds
      const TOTAL_ROUNDS: number = 10; // 1 initial study + 9 more study/break rounds
      // New constant for minimum break duration (2 minutes in milliseconds)
      const MIN_BREAK_DURATION_MS: number = 2 * 60 * 1000;

      /**
       * Displays the custom message box.
       * @param {string} message - The message to display.
       */
      const showMessage = useCallback((message: string) => {
            setMessageBoxText(message);
            setMessageBoxVisible(true);
      }, []);

      /**
       * Hides the custom message box.
       */
      const hideMessageBox = useCallback(() => {
            setMessageBoxVisible(false);
            setMessageBoxText('');
      }, []);

      /**
       * Formats milliseconds into a human-readable string (MM:SS).
       * @param {number} ms - Time in milliseconds.
       * @returns {string} Formatted time string.
       */
      const formatTime = useCallback((ms: number): string => {
            const totalSeconds = Math.floor(ms / 1000);
            const minutes = Math.floor(totalSeconds / 60);
            const seconds = totalSeconds % 60;

            const pad = (num: number, len: number = 2): string => num.toString().padStart(len, '0');
            return `${pad(minutes)}:${pad(seconds)}`;
      }, []);

      /**
       * Starts or resumes the Study Time timer.
       */
      const startStudyTime = useCallback(() => {
            if (timerState === 'completed') {
            showMessage(`Sequence complete! Click Reset to start a new sequence.`);
            return;
            }
            setTimerState('study_timing');
            // When starting a new phase or resuming from pause, adjust lastTickTimeRef
            lastTickTimeRef.current = performance.now() - currentPhaseElapsedTime;
      }, [timerState, currentPhaseElapsedTime, showMessage]);

      /**
       * Starts or resumes the Break Time timer (countdown).
       * This function now consistently applies the minimum break duration.
       * @param {number} studyDuration - The duration of the preceding study phase.
       */
      const startBreakTime = useCallback((studyDuration: number) => { // Added studyDuration parameter
            if (timerState === 'completed') {
            showMessage(`Sequence complete! Click Reset to start a new sequence.`);
            return;
            }
            setTimerState('break_timing');
            // Calculate the break duration, ensuring it's at least MIN_BREAK_DURATION_MS
            const calculatedBreakDuration = studyDuration * selectedBreakFactor; // Use passed studyDuration
            const finalBreakDuration = Math.max(MIN_BREAK_DURATION_MS, calculatedBreakDuration);
            setCurrentBreakDurationTarget(finalBreakDuration);
            setCurrentPhaseElapsedTime(0); // Reset elapsed time for a new break phase
            lastTickTimeRef.current = performance.now(); // Reset start time for break

            console.log(`[startBreakTime] studyDuration received: ${formatTime(studyDuration)}`);
            console.log(`[startBreakTime] selectedBreakFactor: ${selectedBreakFactor}`);
            console.log(`[startBreakTime] calculatedBreakDuration: ${formatTime(calculatedBreakDuration)}`);
            console.log(`[startBreakTime] MIN_BREAK_DURATION_MS: ${formatTime(MIN_BREAK_DURATION_MS)}`);
            console.log(`[startBreakTime] finalBreakDuration (set as target): ${formatTime(finalBreakDuration)}`);

      }, [timerState, showMessage, MIN_BREAK_DURATION_MS, selectedBreakFactor, formatTime]); // Removed baseStudyDuration from dependencies

      /**
       * Stops the current Study Time (only for the first round), records it, and initiates Break Time.
       */
      const stopStudyTime = useCallback(() => {
            if (timerState !== 'study_timing' || currentRound !== 1) return;

            if (timerIntervalRef.current !== null) { // Type check for clearInterval
            clearInterval(timerIntervalRef.current); // Stop the study timer
            timerIntervalRef.current = null; // Clear the ref
            }

            // Ensure baseStudyDuration is at least 1 second to prevent instant break completion
            const recordedStudyTime = Math.max(1000, currentPhaseElapsedTime);
            setBaseStudyDuration(recordedStudyTime); // Set the base duration for subsequent rounds

            setRecordedTimes(prev => [...prev, { type: 'Study Time', duration: recordedStudyTime }]); // Add to recorded list

            console.log(`[stopStudyTime] First study round ended. Captured currentPhaseElapsedTime: ${formatTime(currentPhaseElapsedTime)}`);
            console.log(`[stopStudyTime] Setting baseStudyDuration to: ${formatTime(recordedStudyTime)}`);

            // Immediately start the break time, passing the recordedStudyTime directly
            startBreakTime(recordedStudyTime); // Pass recordedStudyTime
      }, [timerState, currentRound, currentPhaseElapsedTime, startBreakTime, formatTime]); // Added formatTime to dependencies

      /**
       * Pauses the current timer (Study or Break).
       */
      const pauseTimer = useCallback(() => {
            if (timerState !== 'study_timing' && timerState !== 'break_timing') return;

            if (timerIntervalRef.current !== null) { // Type check for clearInterval
            clearInterval(timerIntervalRef.current); // Stop the timer
            timerIntervalRef.current = null; // Clear the ref
            }

            // Update timerState to paused
            if (timerState === 'study_timing') {
            setTimerState('study_paused');
            } else if (timerState === 'break_timing') {
            setTimerState('break_paused');
            }
      }, [timerState]);

      /**
       * Resumes the current timer (Study or Break).
       */
      const continueTimer = useCallback(() => {
            if (timerState !== 'study_paused' && timerState !== 'break_paused') return;

            // Resume based on the paused state
            if (timerState === 'study_paused') {
            startStudyTime(); // This will set timerState to 'study_timing' and restart interval
            } else if (timerState === 'break_paused') {
            // For resuming break, we don't recalculate duration, just continue the existing one
            setTimerState('break_timing');
            lastTickTimeRef.current = performance.now() - currentPhaseElapsedTime;
            }
      }, [timerState, startStudyTime, currentPhaseElapsedTime]); // startBreakTime removed as it's not needed for resuming break

      /**
       * Resets all timer states and clears recorded times.
       */
      const resetTimer = useCallback(() => {
            if (timerIntervalRef.current !== null) { // Type check for clearInterval
            clearInterval(timerIntervalRef.current); // Ensure any running interval is cleared
            timerIntervalRef.current = null; // Clear the ref
            }

            setTimerState('idle');
            setCurrentPhaseElapsedTime(0);
            setBaseStudyDuration(0);
            setCurrentBreakDurationTarget(0);
            setCurrentRound(1);
            setRecordedTimes([]);
            lastTickTimeRef.current = performance.now(); // Reset for fresh start
            showMessage(`Timer sequence reset. Ready to begin!`);
      }, [showMessage]);
}