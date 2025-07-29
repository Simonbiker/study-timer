import React, { useState, useEffect, useRef, useCallback } from 'react';
import garden from '/images/garden.jpg?url';
import lavenderField from '/images/lavenderField.jpg?url';
import mountainSunrise from '/images/mountainSunrise.jpg?url';
import london from '/images/london.jpg?url';
import spain from '/images/spain.jpg?url';

// Main App component for the Pomodoro Stopwatch
const App = () => {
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
    // Default background (Mountain Sunrise image)
    const [selectedBackground, setSelectedBackground] = useState<string>(mountainSunrise); 

    // Refs to hold mutable values that don't trigger re-renders, like interval IDs
    const timerIntervalRef = useRef<number | null>(null);
    const lastTickTimeRef = useRef<number>(performance.now()); // Tracks the last time the timer updated for accurate elapsed time calculation

    // Constant for the total number of study rounds
    const TOTAL_ROUNDS: number = 10; // 1 initial study + 9 more study/break rounds
    // New constant for minimum break duration (2 minutes in milliseconds)
    const MIN_BREAK_DURATION_MS: number = 2 * 60 * 1000;

    // Array of background image options (reverted to static images)
    const backgroundOptions = [
        { label: 'Garden', url: garden }, // New URL
        { label: 'Lavender Field', url: lavenderField }, // New URL
        { label: 'London', url: london }, // New URL
        { label: 'Spain', url: spain }, // New URL
        { label: 'Mountain Sunrise', url: mountainSunrise }, // New URL
        // { label: 'Nature: Forest Path', url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D' },
        // { label: 'Nature: Desert Sunset', url: 'https://images.unsplash.com/photo-1506187315510-482a893459c0?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D' }, // New URL
        // { label: 'City: New York City Night', url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?q=80&w=2044&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D' },
        // { label: 'City: Tokyo Street', url: 'https://images.unsplash.com/photo-1540316527506-5321f55811c7?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D' }, // New URL
        // { label: 'City: London Big Ben', url: 'https://images.unsplash.com/photo-1594914101683-9366113b28b6?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D' }, // New URL
    ];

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
     * Sends a browser notification if permission is granted.
     * @param {string} title - The title of the notification.
     * @param {string} body - The body text of the notification.
     */
    const sendNotification = useCallback((title: string, body: string) => {
        if (Notification.permission === "granted") {
            new Notification(title, { body: body });
        }
    }, []);

    /**
     * Requests notification permission from the user.
     * This is called once when the component mounts.
     */
    useEffect(() => {
        if (!("Notification" in window)) {
            console.warn("This browser does not support desktop notification");
        } else if (Notification.permission === "default") {
            Notification.requestPermission().then(permission => {
                if (permission === "granted") {
                    console.log("Notification permission granted.");
                } else {
                    console.log("Notification permission denied.");
                }
            });
        }
    }, []); // Empty dependency array means this runs once on mount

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

    /**
     * Effect hook to manage the timer interval.
     * This runs whenever timerState, baseStudyDuration, currentBreakDurationTarget, or currentRound changes.
     */
    useEffect(() => {
        // Function to handle each tick of the timer
        const tick = () => {
            const now = performance.now();
            const delta = now - lastTickTimeRef.current; // Time elapsed since last tick
            lastTickTimeRef.current = now; // Update last tick time

            setCurrentPhaseElapsedTime(prevElapsedTime => {
                const newElapsedTime = prevElapsedTime + delta;

                // Logic for automatically stopping/transitioning phases
                if (timerState === 'study_timing' && currentRound !== 1 && newElapsedTime >= baseStudyDuration) {
                    // Subsequent study round finished
                    if (timerIntervalRef.current !== null) { // Type check for clearInterval
                        clearInterval(timerIntervalRef.current);
                    }
                    sendNotification("Study Time Finished!", "Time for a break!");
                    // Call startBreakTime to ensure consistent break calculation, passing baseStudyDuration
                    startBreakTime(baseStudyDuration); // Pass baseStudyDuration
                    return 0; // Return 0 to reset elapsed time for the next phase
                } else if (timerState === 'break_timing' && newElapsedTime >= currentBreakDurationTarget) {
                    // Break round finished
                    if (timerIntervalRef.current !== null) { // Type check for clearInterval
                        clearInterval(timerIntervalRef.current);
                    }
                    sendNotification("Break Time Finished!", "Time to study again!");
                    if (currentRound < TOTAL_ROUNDS) {
                        setCurrentRound(prev => prev + 1); // Move to next study round
                        setTimerState('study_timing');
                        setCurrentPhaseElapsedTime(0); // Reset elapsed time for the new study phase
                        lastTickTimeRef.current = performance.now(); // Reset start time for study
                    } else {
                        setTimerState('completed'); // All rounds completed
                        showMessage(`Well done! The hard work will pay off.`); // Updated message
                    }
                    return 0; // Return 0 to reset elapsed time for the next phase
                }
                return newElapsedTime; // Return updated elapsed time
            });
        };

        // Start interval if currently timing
        if (timerState === 'study_timing' || timerState === 'break_timing') {
            // Clear any existing interval before setting a new one to prevent duplicates
            if (timerIntervalRef.current !== null) { // Type check for clearInterval
                clearInterval(timerIntervalRef.current);
            }
            // Set the interval to update every second
            timerIntervalRef.current = window.setInterval(tick, 1000); // Use window.setInterval for clarity with types
        } else {
            // Clear interval if not timing (e.g., idle, paused, completed)
            if (timerIntervalRef.current !== null) { // Type check for clearInterval
                clearInterval(timerIntervalRef.current);
                timerIntervalRef.current = null;
            }
        }

        // Cleanup function: runs when the component unmounts or dependencies change
        return () => {
            if (timerIntervalRef.current !== null) { // Type check for clearInterval
                clearInterval(timerIntervalRef.current);
            }
        };
    }, [timerState, baseStudyDuration, currentBreakDurationTarget, currentRound, sendNotification, showMessage, startBreakTime]); // Removed selectedBreakFactor from useEffect dependencies as startBreakTime now takes it as a parameter

    // --- Dynamic Display Values based on State ---
    let displayValue: number;
    let timerInfoText: string = '';
    let dynamicMessageText: string = '';
    let startStopButtonText: string = '';
    let startStopButtonClass: string = '';
    let startStopButtonDisabled: boolean = false;
    let pauseContinueButtonText: string = 'Pause';
    let pauseContinueButtonClass: string = 'bg-red-500 hover:bg-red-600'; // Default for pause/stop
    let pauseContinueButtonDisabled: boolean = false;

    if (timerState === 'study_timing') {
        if (currentRound === 1) {
            displayValue = currentPhaseElapsedTime;
            timerInfoText = `Study Time (Round ${currentRound} of ${TOTAL_ROUNDS})`;
            startStopButtonText = 'Stop Study';
            startStopButtonClass = 'bg-red-500 hover:bg-red-600'; // Red for stop
        } else {
            const remainingTime = baseStudyDuration - currentPhaseElapsedTime;
            displayValue = Math.max(0, remainingTime);
            timerInfoText = `Study Time (Round ${currentRound} of ${TOTAL_ROUNDS}): Target ${formatTime(baseStudyDuration)}`;
            startStopButtonText = 'Study Active';
            startStopButtonClass = 'bg-gray-500 cursor-not-allowed'; // Neutral/disabled look
            startStopButtonDisabled = true; // Subsequent study rounds auto-stop
        }
        dynamicMessageText = 'Study you got this!';
    } else if (timerState === 'break_timing') {
        const remainingTime = currentBreakDurationTarget - currentPhaseElapsedTime;
        displayValue = Math.max(0, remainingTime);
        timerInfoText = `Break Time (Round ${currentRound} of ${TOTAL_ROUNDS}): Target ${formatTime(currentBreakDurationTarget)}`;
        dynamicMessageText = 'Time for a rest!';
        startStopButtonText = 'Break Active';
        startStopButtonClass = 'bg-gray-500 cursor-not-allowed'; // Neutral/disabled look
        startStopButtonDisabled = true;
    } else if (timerState === 'study_paused') {
        displayValue = (currentRound === 1) ? currentPhaseElapsedTime : Math.max(0, baseStudyDuration - currentPhaseElapsedTime);
        timerInfoText = `Study Time Paused (Round ${currentRound} of ${TOTAL_ROUNDS})`;
        dynamicMessageText = 'Study you got this!';
        startStopButtonText = 'Continue Study';
        startStopButtonClass = 'bg-green-500 hover:bg-green-600'; // Green for continue
        pauseContinueButtonText = 'Continue';
        pauseContinueButtonClass = 'bg-green-500 hover:bg-green-600'; // Green for continue
    } else if (timerState === 'break_paused') {
        displayValue = Math.max(0, currentBreakDurationTarget - currentPhaseElapsedTime);
        timerInfoText = `Break Time Paused (Round ${currentRound} of ${TOTAL_ROUNDS})`;
        dynamicMessageText = 'Time for a rest!';
        startStopButtonText = 'Break Paused';
        startStopButtonClass = 'bg-gray-500 cursor-not-allowed'; // Neutral/disabled look
        startStopButtonDisabled = true;
        pauseContinueButtonText = 'Continue';
        pauseContinueButtonClass = 'bg-green-500 hover:bg-green-600'; // Green for continue
    } else if (timerState === 'completed') {
        displayValue = 0;
        timerInfoText = `Sequence Completed!`;
        dynamicMessageText = 'All done! Great work!';
        startStopButtonText = 'Sequence Complete!';
        startStopButtonClass = 'bg-gray-500 cursor-not-allowed'; // Neutral/disabled look
        startStopButtonDisabled = true;
        pauseContinueButtonDisabled = true;
    } else { // idle state
        displayValue = 0;
        timerInfoText = `Click Start to begin Study Time (Round 1 of ${TOTAL_ROUNDS})`;
        dynamicMessageText = 'Get ready to study!';
        startStopButtonText = 'Start Study';
        startStopButtonClass = 'bg-green-500 hover:bg-green-600'; // Green for start
        pauseContinueButtonDisabled = true;
    }

    // --- Event Handlers ---
    const handleStartStopClick = () => {
        if (timerState === 'idle' || timerState === 'study_paused') {
            startStudyTime();
        } else if (timerState === 'study_timing' && currentRound === 1) {
            stopStudyTime();
        }
    };

    const handlePauseContinueClick = () => {
        if (timerState === 'study_timing' || timerState === 'break_timing') {
            pauseTimer();
        } else if (timerState === 'study_paused' || timerState === 'break_paused') {
            continueTimer();
        }
    };

    return (
        <div
            className="relative flex flex-col items-center justify-center min-h-screen p-4 font-inter bg-cover bg-center transition-all duration-500 ease-in-out"
            style={{ backgroundImage: `url(${selectedBackground})` }} // Use selectedBackground state
        >
            {/* Overlay for text visibility */}
            <div className="absolute inset-0 bg-black opacity-40"></div>

            <div className="relative z-10 bg-gray-900/50 rounded-3xl shadow-xl p-10 w-full max-w-2xl flex flex-col gap-6 text-white">
                {/* Intro Panel */}
                <div className="bg-cyan-50/80 rounded-2xl p-6 mb-6 text-left shadow-md text-gray-900">
                    <h2 className="text-center text-3xl font-bold text-teal-800 mb-2">Pomodoro Stop watch</h2>
                    <h3 className="text-center text-xl font-semibold text-teal-600 mb-4">with a twist.</h3>
                    <p className="text-gray-700 text-base leading-relaxed">
                        Start the timer and press stop the moment you get distracted.
                        The rest time is 50% of that time. Complete as many rounds as you can.
                        If it's break time, stop what you're doing and take a break.
                        Even if you are in the middle of something. This will allow you to keep motivation and give your brain time to rest and remember what you have learnt.
                    </p>
                </div>

                {/* Main Timer Section */}
                <h1 className="text-3xl font-bold text-gray-100 text-center">Study & Break Timer</h1> {/* Added text-center */}
                {/* Break Duration Selector */}
                <div className="flex flex-col md:flex-row items-center justify-center gap-2 mb-4">
                    <label htmlFor="breakDurationSelect" className="text-gray-200 text-lg whitespace-nowrap">Break Duration:</label>
                    <select
                        id="breakDurationSelect"
                        className="p-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full md:w-auto bg-gray-700 text-white"
                        value={selectedBreakFactor}
                        onChange={(e) => setSelectedBreakFactor(parseFloat(e.target.value))}
                        disabled={timerState !== 'idle'} // Only allow changing when idle
                    >
                        <option value={0.25}>25% of Study Time</option>
                        <option value={0.5}>50% of Study Time</option>
                        <option value={0.75}>75% of Study Time</option>
                        <option value={1}>100% of Study Time</option>
                    </select>
                </div>

                {/* Background Selector */}
                <div className="flex flex-col md:flex-row items-center justify-center gap-2 mb-4">
                    <label htmlFor="backgroundSelect" className="text-gray-200 text-lg whitespace-nowrap">Background:</label>
                    <select
                        id="backgroundSelect"
                        className="p-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full md:w-auto bg-gray-700 text-white"
                        value={selectedBackground}
                        onChange={(e) => setSelectedBackground(e.target.value)}
                    >
                        {backgroundOptions.map((option, index) => (
                            <option key={index} value={option.url}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </div>

                <h2 id="dynamicMessage" className="text-xl font-semibold text-gray-100 mb-4 text-center">{dynamicMessageText}</h2> {/* Added text-center */}
                <p className="text-lg text-gray-200 mb-4 text-center">{timerInfoText}</p> {/* Added text-center */}
                <div className="text-7xl font-extrabold text-white mb-4 min-h-16 flex items-center justify-center">
                    {formatTime(displayValue)}
                </div>

                {/* Buttons Group */}
                <div className="flex gap-4 justify-center flex-wrap">
                    <button
                        id="startStopBtn"
                        className={`py-3 px-7 text-lg font-semibold rounded-xl cursor-pointer transition-all duration-200 ease-in-out shadow-md hover:translate-y-[-2px] hover:shadow-lg text-white ${startStopButtonClass}`}
                        onClick={handleStartStopClick}
                        disabled={startStopButtonDisabled}
                    >
                        {startStopButtonText}
                    </button>
                    <button
                        id="pauseContinueBtn"
                        className={`py-3 px-7 text-lg font-semibold rounded-xl cursor-pointer transition-all duration-200 ease-in-out shadow-md hover:translate-y-[-2px] hover:shadow-lg text-white ${pauseContinueButtonClass}`}
                        onClick={handlePauseContinueClick}
                        disabled={pauseContinueButtonDisabled}
                    >
                        {pauseContinueButtonText}
                    </button>
                    <button
                        id="resetBtn"
                        className="py-3 px-7 text-lg font-semibold rounded-xl cursor-pointer transition-all duration-200 ease-in-out shadow-md hover:translate-y-[-2px] hover:shadow-lg text-white bg-slate-600 hover:bg-slate-700"
                        onClick={resetTimer}
                    >
                        Reset
                    </button>
                </div>

                {/* Recorded Times Section */}
                <div className="mt-8 pt-6 border-t border-gray-700 text-left">
                    <h3 className="text-2xl font-bold text-gray-100 mb-4">Length of study time</h3>
                    <ul id="recordedTimesList" className="list-none p-0 max-h-64 overflow-y-auto border border-gray-700 rounded-lg bg-gray-800/50">
                        {recordedTimes.map((record, index) => (
                            <li key={index} className="py-3 px-4 border-b border-gray-700 flex justify-between items-center last:border-b-0">
                                <span className="font-semibold text-gray-200">{record.type}:</span>
                                <span className="font-mono text-blue-400">{formatTime(record.duration)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            {/* Custom Message Box */}
            {messageBoxVisible && (
                <div id="messageBox" className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white p-8 rounded-xl shadow-2xl z-50 flex flex-col gap-4 items-center">
                    <p id="messageText" className="text-xl text-gray-800">{messageBoxText}</p>
                    <button id="messageBoxCloseBtn" onClick={hideMessageBox} className="bg-blue-600 text-white py-2 px-6 rounded-lg cursor-pointer transition-colors duration-200 hover:bg-blue-700">OK</button>
                </div>
            )}
        </div>
    );
};

export default App;
