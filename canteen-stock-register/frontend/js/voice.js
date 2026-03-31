/**
 * Voice-Driven Adaptive Predictive Ingredient-Level Inventory Control System
 * Frontend Voice Module — V2.0 (Enhanced Capture)
 */

class VoiceAssistant {
    constructor() {
        this.recognition = null;
        this.synth = window.speechSynthesis;
        this.isListening = false;
        this.setupRecognition();
    }

    setupRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            console.error("Speech Recognition not supported in this browser.");
            return;
        }

        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;          // Keep listening until manually stopped
        this.recognition.lang = 'en-IN';             // Indian English — best for Telugu-English mix
        this.recognition.interimResults = true;       // Show words as they come in
        this.recognition.maxAlternatives = 3;         // Get multiple interpretations

        let finalTranscript = '';

        this.recognition.onstart = () => {
            this.isListening = true;
            finalTranscript = '';
            this.updateUI('Listening...', true);
        };

        this.recognition.onresult = (event) => {
            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript + ' ';
                } else {
                    interimTranscript += transcript;
                }
            }

            // Show live transcription in the insight console
            const display = finalTranscript || interimTranscript;
            this.updateCommandLog(`🎤 "${display.trim()}"`, true);
        };

        this.recognition.onerror = (event) => {
            console.error("Speech recognition error:", event.error);
            if (event.error === 'no-speech') {
                this.updateCommandLog('No speech detected. Try again.');
            } else if (event.error === 'audio-capture') {
                this.updateCommandLog('Microphone not found. Check permissions.');
            } else {
                this.updateCommandLog(`Error: ${event.error}`);
            }
            this.stop();
        };

        this.recognition.onend = () => {
            this.isListening = false;
            this.updateUI('Ready', false);

            // Process whatever was captured
            const text = finalTranscript.trim();
            if (text.length > 0) {
                console.log("Final Voice Input:", text);
                this.processCommand(text);
            } else {
                this.updateCommandLog("Didn't catch anything. Tap the mic and speak clearly.");
            }
        };
    }

    start() {
        if (this.recognition && !this.isListening) {
            this.recognition.start();
        }
    }

    stop() {
        if (this.recognition && this.isListening) {
            this.recognition.stop();
        }
    }

    toggle() {
        if (this.isListening) {
            this.stop();
        } else {
            this.start();
        }
    }

    updateUI(status, active = false) {
        const micBtn = document.getElementById('voice-mic-btn');
        const statusText = document.getElementById('voice-status');
        if (micBtn) {
            micBtn.classList.toggle('pulse', active);
            micBtn.style.background = active 
                ? 'linear-gradient(135deg, #ef4444, #f97316)' 
                : 'linear-gradient(135deg, var(--primary), var(--secondary))';
        }
        if (statusText) {
            statusText.textContent = status;
        }
    }

    /**
     * Send raw transcript to backend for intelligent NLP processing
     */
    async processCommand(text) {
        this.updateCommandLog(`Processing: "${text}"`);
        this.executeIntent(text);
    }

    async executeIntent(rawText) {
        try {
            const response = await window.api.Voice.process({
                raw_text: rawText
            });

            this.speak(response.voice_response);
            this.updateCommandLog(`✅ ${response.voice_response}`);
            
            // Trigger Visual Liveness: Refresh page data
            this.refreshCurrentPage();

            // Handle Navigation Intent
            if (response.intents) {
                const navIntent = response.intents.find(i => i.action === 'navigate');
                if (navIntent) {
                    this.handleNavigation(navIntent.raw);
                }
            }

            window.app.showAlert(response.voice_response, 'success');
        } catch (error) {
            console.error("Execution error:", error);
            const msg = error.message || "Failed to process command.";
            this.speak(msg);
            this.updateCommandLog(`❌ ${msg}`);
            window.app.showAlert(msg, 'error');
        }
    }

    refreshCurrentPage() {
        const path = window.location.pathname;
        if (path.includes('dashboard') && typeof loadDashboardData === 'function') loadDashboardData();
        if (path.includes('stock') && typeof loadStockData === 'function') loadStockData();
        if (path.includes('sales') && typeof loadSalesData === 'function') loadSalesData();
        if (path.includes('predictions') && typeof loadPredictionsData === 'function') loadPredictionsData();
    }

    updateCommandLog(msg, isLive = false) {
        const log = document.getElementById('voice-insight-log');
        if (log) {
            if (isLive && log.firstChild && log.firstChild._isLive) {
                log.firstChild.innerHTML = `<span style="opacity: 0.5;">></span> ${msg}`;
                return;
            }
            const entry = document.createElement('div');
            entry._isLive = isLive;
            entry.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
            entry.style.padding = '4px 0';
            entry.style.fontSize = '0.65rem';
            entry.style.color = isLive ? '#facc15' : 'var(--primary)';
            entry.innerHTML = `<span style="opacity: 0.5;">></span> ${msg}`;
            log.prepend(entry);
            while (log.childNodes.length > 6) log.removeChild(log.lastChild);
        }
    }

    handleNavigation(text) {
        const transcript = text.toLowerCase();
        let target = null;
        if (transcript.includes('dashboard')) target = 'dashboard.html';
        else if (transcript.includes('stock')) target = 'stock.html';
        else if (transcript.includes('sales')) target = 'sales.html';
        else if (transcript.includes('prediction')) target = 'predictions.html';
        else if (transcript.includes('log')) target = 'logs.html';

        if (target) {
            this.speak("Navigating to " + target.replace('.html', ''));
            setTimeout(() => window.location.href = target, 1000);
        } else {
            this.speak("Which page would you like to see?");
        }
    }

    speak(text) {
        if (!this.synth) return;
        this.synth.cancel(); // Cancel any ongoing speech
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.lang = 'en-IN';
        this.synth.speak(utterance);
    }
}

// Initialize and expose
window.voice = new VoiceAssistant();
