// ============================================
// MOONWALKER 101 - JavaScript Final CORREGIDO
// ============================================

// Variables globales
let audioContext;
let masterGain;
let activeVoices = new Map();
let allKeys = [];
let lfoNodes = {
    oscillator: null,
    gain: null,
    delay: null,
    filter: null,
    modulationGain: null
};
let currentLFOMode = 'none';
let isLFOEnabled = false;

// ============================================
// NUEVAS VARIABLES PARA FUNCIONALIDADES AÑADIDAS
// ============================================

// Variables para visualización de audio
let analyserTime;
let analyserFreq;
let dataArrayTime;
let dataArrayFreq;
let waveformCanvas;
let spectrumCanvas;
let waveformCtx;
let spectrumCtx;
let animationId;

// Variables para filtros
let activeFilter = 'lpf';
let filterNode = null;
let filterFreqValue = 1000;

// Variables para cálculo de notas musicales
const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const A4_FREQ = 440; // Afinación estándar

// Constantes
const SEMITONES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const MAX_FREQ = 20000;
const MIN_FREQ = 20;
const ATTACK_TIME = 0.01;
const RELEASE_TIME = 0.1;

// Elementos del DOM
const pianoKeys = document.querySelectorAll(".piano-keys .key");
const masterVolumeSlider = document.getElementById("masterVolume");
const masterVolumeValue = document.getElementById("masterVolumeValue");
const showKeysCheckbox = document.getElementById("showKeys");
const currentNoteDisplay = document.getElementById("currentNote");
const currentFreqDisplay = document.getElementById("currentFreq");

// Oscilador 1
const waveOptions = document.querySelectorAll(".wave-option");
const baseFreqInput = document.getElementById("baseFreq");
const freqError1 = document.getElementById("freqError1");
const osc1LevelSlider = document.getElementById("osc1Level");
const osc1LevelValue = document.getElementById("osc1LevelValue");

// Armónicos OSC1
const harmonicToggles = document.querySelectorAll(".harmonic-toggle");
const harmonicLevels = document.querySelectorAll(".knob-small[data-harmonic]");
const harmonicValueDisplays = {
    3: document.getElementById("harmonic3Value"),
    5: document.getElementById("harmonic5Value"),
    6: document.getElementById("harmonic6Value"),
    7: document.getElementById("harmonic7Value")
};

// Oscilador 2
const osc2FreqInput = document.getElementById("osc2Freq");
const freqError2 = document.getElementById("freqError2");
const osc2LevelSlider = document.getElementById("osc2Level");
const osc2LevelValue = document.getElementById("osc2LevelValue");

// Armónicos OSC2
const osc2HarmonicRadios = document.querySelectorAll("input[name='osc2Harmonic']");
const osc2HarmonicLevels = {
    3: document.getElementById("osc2Harmonic3Level"),
    5: document.getElementById("osc2Harmonic5Level"),
    6: document.getElementById("osc2Harmonic6Level"),
    7: document.getElementById("osc2Harmonic7Level")
};
const osc2HarmonicValueDisplays = {
    3: document.getElementById("osc2Harmonic3Value"),
    5: document.getElementById("osc2Harmonic5Value"),
    6: document.getElementById("osc2Harmonic6Value"),
    7: document.getElementById("osc2Harmonic7Value")
};

// Efectos LFO
const lfoOnCheckbox = document.getElementById("lfoOn");
const effectButtons = document.querySelectorAll(".effect-button");
const lfoFreqSlider = document.getElementById("lfoFreq");
const lfoFreqValue = document.getElementById("lfoFreqValue");
const lfoDepthSlider = document.getElementById("lfoDepth");
const lfoDepthValue = document.getElementById("lfoDepthValue");

// ============================================
// NUEVOS ELEMENTOS DEL DOM AÑADIDOS
// ============================================

// Filtros
const filterOptions = document.querySelectorAll(".filter-option");
const filterFreqSlider = document.getElementById("filterFreq");
const filterFreqValueDisplay = document.getElementById("filterFreqValue");

// Fader horizontal para LFO Mix
const faderHorizontalTrack = document.querySelector('.fader-horizontal-track');
const faderHorizontalThumb = document.querySelector('.fader-horizontal-thumb');

// Mensaje de error
const errorPopup = document.getElementById("errorPopup");
const errorMessage = document.getElementById("errorMessage");

// ============================================
// FUNCIONES NUEVAS PARA LAS MEJORAS
// ============================================

/**
 * Calcula el nombre de la nota musical a partir de la frecuencia
 * @param {number} frequency - Frecuencia en Hz
 * @returns {string} Nombre de la nota con octava (ej: "C4", "D#3")
 */
function getNoteNameFromFrequency(frequency) {
    if (frequency <= 0) return "--";
    
    // Calcular número de semitonos desde A4
    const semitonesFromA4 = 12 * Math.log2(frequency / A4_FREQ);
    const roundedSemitones = Math.round(semitonesFromA4);
    
    // Calcular índice de nota (0-11)
    let noteIndex = (roundedSemitones % 12 + 12) % 12;
    let noteName = noteNames[noteIndex];
    
    // Calcular octava (A4 es octava 4)
    const octave = Math.floor((roundedSemitones + 9) / 12) + 4;
    
    return `${noteName}${octave}`;
}

/**
 * Inicializa los analizadores de audio para visualización
 */
function initializeAudioAnalyzers() {
    if (!audioContext || !masterGain) return;
    
    try {
        console.log("Inicializando analizadores de audio...");
        
        // Analizador para forma de onda (dominio del tiempo)
        analyserTime = audioContext.createAnalyser();
        analyserTime.fftSize = 2048;
        analyserTime.smoothingTimeConstant = 0.3;
        analyserTime.minDecibels = -90;
        analyserTime.maxDecibels = 0;
        dataArrayTime = new Uint8Array(analyserTime.fftSize);
        
        // Analizador para espectro de frecuencia (FFT)
        analyserFreq = audioContext.createAnalyser();
        analyserFreq.fftSize = 2048;
        analyserFreq.smoothingTimeConstant = 0.3;
        analyserFreq.minDecibels = -90;
        analyserFreq.maxDecibels = -10;
        dataArrayFreq = new Uint8Array(analyserFreq.frequencyBinCount);
        
        // ============================================
        // CORRECCIÓN: Conectar analizadores correctamente
        // ============================================
        
        // Desconectar masterGain del destino actual
        masterGain.disconnect();
        
        // Conectar masterGain a los analizadores
        masterGain.connect(analyserTime);
        masterGain.connect(analyserFreq);
        
        // Y también conectar masterGain directamente al destino
        masterGain.connect(audioContext.destination);
        
        console.log("Analizadores configurados correctamente");
        
        // Obtener canvas
        waveformCanvas = document.getElementById("waveformCanvas");
        spectrumCanvas = document.getElementById("spectrumCanvas");
        
        if (!waveformCanvas || !spectrumCanvas) {
            console.error("No se encontraron los canvas");
            return;
        }
        
        waveformCtx = waveformCanvas.getContext("2d");
        spectrumCtx = spectrumCanvas.getContext("2d");
        
        // Configurar canvas
        waveformCanvas.width = waveformCanvas.offsetWidth;
        waveformCanvas.height = waveformCanvas.offsetHeight;
        spectrumCanvas.width = spectrumCanvas.offsetWidth;
        spectrumCanvas.height = spectrumCanvas.offsetHeight;
        
        console.log("Canvas configurados:", {
            waveform: `${waveformCanvas.width}x${waveformCanvas.height}`,
            spectrum: `${spectrumCanvas.width}x${spectrumCanvas.height}`
        });
        
        // Iniciar animación de visualización
        startVisualization();
        
    } catch (error) {
        console.error("Error al inicializar analizadores de audio:", error);
        showError("Error en visualizaciones de audio");
    }
}

/**
 * Inicia la animación de visualización de audio
 */
function startVisualization() {
    if (!waveformCanvas || !spectrumCanvas) return;
    
    // Limpiar animación anterior si existe
    if (animationId) {
        cancelAnimationFrame(animationId);
    }
    
    function draw() {
        if (!analyserTime || !analyserFreq) return;
        
        // Actualizar tamaños de canvas si han cambiado
        waveformCanvas.width = waveformCanvas.offsetWidth;
        waveformCanvas.height = waveformCanvas.offsetHeight;
        spectrumCanvas.width = spectrumCanvas.offsetWidth;
        spectrumCanvas.height = spectrumCanvas.offsetHeight;
        
        // Dibujar forma de onda
        drawWaveform();
        
        // Dibujar espectro de frecuencia
        drawSpectrum();
        
        animationId = requestAnimationFrame(draw);
    }
    
    draw();
}

/**
 * Dibuja la forma de onda en el canvas
 */
function drawWaveform() {
    if (!analyserTime || !dataArrayTime) return;
    
    analyserTime.getByteTimeDomainData(dataArrayTime);
    
    const width = waveformCanvas.width;
    const height = waveformCanvas.height;
    const centerY = height / 2;
    
    // Limpiar canvas
    waveformCtx.fillStyle = "rgba(0, 0, 0, 0.1)";
    waveformCtx.fillRect(0, 0, width, height);
    
    // Dibujar cuadrícula
    waveformCtx.strokeStyle = "rgba(255, 0, 60, 0.1)";
    waveformCtx.lineWidth = 1;
    
    // Línea central
    waveformCtx.beginPath();
    waveformCtx.moveTo(0, centerY);
    waveformCtx.lineTo(width, centerY);
    waveformCtx.stroke();
    
    // Dibujar forma de onda
    waveformCtx.lineWidth = 2;
    waveformCtx.strokeStyle = "var(--neon-red)";
    waveformCtx.beginPath();
    
    const sliceWidth = width / dataArrayTime.length;
    let x = 0;
    
    for (let i = 0; i < dataArrayTime.length; i++) {
        const v = dataArrayTime[i] / 128.0;
        const y = v * centerY;
        
        if (i === 0) {
            waveformCtx.moveTo(x, y);
        } else {
            waveformCtx.lineTo(x, y);
        }
        
        x += sliceWidth;
    }
    
    waveformCtx.lineTo(width, centerY);
    waveformCtx.stroke();
    
    // Efecto de brillo
    const gradient = waveformCtx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, "rgba(255, 0, 60, 0)");
    gradient.addColorStop(0.5, "rgba(255, 0, 60, 0.8)");
    gradient.addColorStop(1, "rgba(255, 0, 60, 0)");
    
    waveformCtx.strokeStyle = gradient;
    waveformCtx.lineWidth = 4;
    waveformCtx.stroke();
}

/**
 * Dibuja el espectro de frecuencia en el canvas
 */
function drawSpectrum() {
    if (!analyserFreq || !dataArrayFreq) return;
    
    analyserFreq.getByteFrequencyData(dataArrayFreq);
    
    const width = spectrumCanvas.width;
    const height = spectrumCanvas.height;
    
    // Limpiar canvas
    spectrumCtx.fillStyle = "rgba(0, 0, 0, 0.1)";
    spectrumCtx.fillRect(0, 0, width, height);
    
    // Dibujar barras del espectro
    const barCount = 128;
    const barWidth = width / barCount;
    
    for (let i = 0; i < barCount; i++) {
        const startIndex = Math.floor((i / barCount) * dataArrayFreq.length);
        const endIndex = Math.floor(((i + 1) / barCount) * dataArrayFreq.length);
        
        let sum = 0;
        for (let j = startIndex; j < endIndex; j++) {
            sum += dataArrayFreq[j];
        }
        const average = sum / (endIndex - startIndex);
        
        const normalized = average / 255;
        const barHeight = normalized * height;
        
        const gradient = spectrumCtx.createLinearGradient(0, height - barHeight, 0, height);
        gradient.addColorStop(0, "#ff003c");
        gradient.addColorStop(1, "#ff3366");
        
        spectrumCtx.fillStyle = gradient;
        spectrumCtx.fillRect(i * barWidth, height - barHeight, barWidth - 1, barHeight);
        
        spectrumCtx.fillStyle = "rgba(255, 255, 255, 0.4)";
        spectrumCtx.fillRect(i * barWidth, height - barHeight, barWidth - 1, 2);
    }
}

/**
 * Crea y configura el filtro activo
 */
function setupFilter() {
    if (!audioContext) return;
    
    // Limpiar filtro anterior
    if (filterNode) {
        filterNode.disconnect();
        filterNode = null;
    }
    
    if (activeFilter === 'none') {
        reconnectAllVoicesToOutput(masterGain);
        return;
    }
    
    // Crear nuevo filtro
    filterNode = audioContext.createBiquadFilter();
    
    // Configurar tipo de filtro
    if (activeFilter === 'lpf') {
        filterNode.type = 'lowpass';
        filterNode.Q.value = 1;
    } else if (activeFilter === 'hpf') {
        filterNode.type = 'highpass';
        filterNode.Q.value = 1;
    }
    
    // Configurar frecuencia de corte
    filterNode.frequency.value = filterFreqValue;
    
    // Conectar filtro al master gain
    filterNode.connect(masterGain);
    
    // Reconectar todas las voces al filtro
    reconnectAllVoicesToOutput(filterNode);
}

/**
 * Actualiza la frecuencia del filtro activo
 */
function updateFilterFrequency() {
    if (!filterNode || activeFilter === 'none') return;
    
    const now = audioContext.currentTime;
    filterNode.frequency.setValueAtTime(filterFreqValue, now);
}

/**
 * Reconfigura todas las voces activas para usar el nuevo output
 */
function reconnectAllVoicesToOutput(outputNode) {
    activeVoices.forEach(voice => {
        if (voice.voiceGain) {
            voice.voiceGain.disconnect();
            
            if (outputNode) {
                voice.voiceGain.connect(outputNode);
            } else {
                voice.voiceGain.connect(masterGain);
            }
        }
    });
}

// ============================================
// CLASE VOICE - MODIFICADA PARA SOPORTAR FILTROS
// ============================================

class Voice {
    constructor(frequency, keyCode) {
        this.frequency = frequency;
        this.keyCode = keyCode;
        this.oscillators = [];
        this.gainNodes = [];
        this.isActive = true;
        
        this.createVoice();
    }
    
    createVoice() {
        const voiceGain = audioContext.createGain();
        
        if (isLFOEnabled) {
            this.connectToLFOEffects(voiceGain);
        } else {
            if (filterNode && activeFilter !== 'none') {
                voiceGain.connect(filterNode);
            } else {
                voiceGain.connect(masterGain);
            }
        }
        
        const now = audioContext.currentTime;
        voiceGain.gain.setValueAtTime(0, now);
        voiceGain.gain.linearRampToValueAtTime(1, now + ATTACK_TIME);
        
        this.createOscillator1(voiceGain);
        this.createOscillator1Harmonics(voiceGain);
        this.createOscillator2(voiceGain);
        this.createOscillator2Harmonic(voiceGain);
        
        this.voiceGain = voiceGain;
    }
    
    connectToLFOEffects(voiceGain) {
        switch(currentLFOMode) {
            case 'chorus':
                if (lfoNodes.delay) {
                    voiceGain.connect(lfoNodes.delay);
                } else {
                    this.connectToFilterOrMaster(voiceGain);
                }
                break;
            case 'phaser':
                if (lfoNodes.filter) {
                    voiceGain.connect(lfoNodes.filter);
                } else {
                    this.connectToFilterOrMaster(voiceGain);
                }
                break;
            case 'tremolo':
                if (lfoNodes.modulationGain) {
                    voiceGain.connect(lfoNodes.modulationGain);
                } else {
                    this.connectToFilterOrMaster(voiceGain);
                }
                break;
            default:
                this.connectToFilterOrMaster(voiceGain);
        }
    }
    
    connectToFilterOrMaster(voiceGain) {
        if (filterNode && activeFilter !== 'none') {
            voiceGain.connect(filterNode);
        } else {
            voiceGain.connect(masterGain);
        }
    }
    
    createOscillator1(outputNode) {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        
        const activeWave = this.getActiveWaveform(1);
        osc.type = activeWave === "pulse" ? "square" : activeWave;
        
        if (activeWave === "pulse") {
            this.configurePulseWave(osc);
        }
        
        osc.frequency.value = this.frequency;
        gain.gain.value = parseFloat(osc1LevelSlider.value);
        
        osc.connect(gain);
        gain.connect(outputNode);
        
        osc.start();
        
        this.oscillators.push(osc);
        this.gainNodes.push(gain);
    }
    
    getActiveWaveform(oscNumber) {
        const selector = oscNumber === 1 ? 
            ".oscillator-panel:nth-child(1) .wave-option.active" :
            ".oscillator-panel:nth-child(2) .wave-option.active";
        
        const activeOption = document.querySelector(selector);
        return activeOption ? activeOption.dataset.wave : "sine";
    }
    
    configurePulseWave(osc) {
        if (osc.setPeriodicWave) {
            const pulseWidth = 0.25;
            const real = new Float32Array(51);
            const imag = new Float32Array(51);
            
            real[0] = 0;
            imag[0] = 0;
            
            for (let n = 1; n <= 50; n++) {
                const a = 2 / (n * Math.PI) * Math.sin(n * Math.PI * pulseWidth);
                real[n] = a * Math.sin(n * Math.PI * pulseWidth * 2);
                imag[n] = a * Math.cos(n * Math.PI * pulseWidth * 2);
            }
            
            const periodicWave = audioContext.createPeriodicWave(real, imag);
            osc.setPeriodicWave(periodicWave);
        }
    }
    
    createOscillator1Harmonics(outputNode) {
        [3, 5, 6, 7].forEach(harmonicNum => {
            const toggle = document.getElementById(`harmonic${harmonicNum}`);
            const levelSlider = document.querySelector(`.knob-small[data-harmonic="${harmonicNum}"]`);
            
            if (toggle && toggle.checked && levelSlider) {
                const osc = audioContext.createOscillator();
                const gain = audioContext.createGain();
                
                const activeWave = this.getActiveWaveform(1);
                osc.type = activeWave === "pulse" ? "square" : activeWave;
                osc.frequency.value = this.frequency * harmonicNum;
                gain.gain.value = parseFloat(levelSlider.value);
                
                osc.connect(gain);
                gain.connect(outputNode);
                
                osc.start();
                
                this.oscillators.push(osc);
                this.gainNodes.push(gain);
            }
        });
    }
    
    createOscillator2(outputNode) {
        const osc2Freq = parseFloat(osc2FreqInput.value);
        if (osc2Freq < MIN_FREQ || osc2Freq > MAX_FREQ) return;
        
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        
        const activeWave = this.getActiveWaveform(2);
        osc.type = activeWave === "pulse" ? "square" : activeWave;
        osc.frequency.value = osc2Freq;
        gain.gain.value = parseFloat(osc2LevelSlider.value);
        
        osc.connect(gain);
        gain.connect(outputNode);
        
        osc.start();
        
        this.oscillators.push(osc);
        this.gainNodes.push(gain);
    }
    
    createOscillator2Harmonic(outputNode) {
        const selectedRadio = document.querySelector('input[name="osc2Harmonic"]:checked');
        if (!selectedRadio || selectedRadio.value === "none") return;
        
        const harmonicNum = parseInt(selectedRadio.value);
        const levelSlider = osc2HarmonicLevels[harmonicNum];
        if (!levelSlider || levelSlider.disabled) return;
        
        const osc2Freq = parseFloat(osc2FreqInput.value);
        const harmonicFreq = osc2Freq * harmonicNum;
        
        if (harmonicFreq < MIN_FREQ || harmonicFreq > MAX_FREQ) return;
        
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        
        const activeWave = this.getActiveWaveform(2);
        osc.type = activeWave === "pulse" ? "square" : activeWave;
        osc.frequency.value = harmonicFreq;
        gain.gain.value = parseFloat(levelSlider.value);
        
        osc.connect(gain);
        gain.connect(outputNode);
        
        osc.start();
        
        this.oscillators.push(osc);
        this.gainNodes.push(gain);
    }
    
    stop() {
        if (!this.isActive) return;
        
        this.isActive = false;
        const now = audioContext.currentTime;
        
        if (this.voiceGain) {
            this.voiceGain.gain.cancelScheduledValues(now);
            this.voiceGain.gain.setValueAtTime(this.voiceGain.gain.value, now);
            this.voiceGain.gain.linearRampToValueAtTime(0, now + RELEASE_TIME);
        }
        
        setTimeout(() => {
            this.oscillators.forEach(osc => {
                try {
                    osc.stop();
                    osc.disconnect();
                } catch (e) {}
            });
            
            this.gainNodes.forEach(gain => {
                try {
                    gain.disconnect();
                } catch (e) {}
            });
            
            if (this.voiceGain) {
                try {
                    this.voiceGain.disconnect();
                } catch (e) {}
            }
        }, RELEASE_TIME * 1000 + 50);
    }
}

// ============================================
// FUNCIONES DE CÁLCULO Y UTILIDAD
// ============================================

function calculateFrequency(semitoneOffset) {
    const baseFreq = parseFloat(baseFreqInput.value);
    return baseFreq * Math.pow(2, semitoneOffset / 12);
}

function validateFrequencyInput(input, isBaseFreq = false) {
    const value = parseFloat(input.value);
    let errorElement = isBaseFreq ? freqError1 : freqError2;
    
    errorElement.textContent = "";
    input.style.borderColor = "";
    
    if (isNaN(value)) {
        showError("Frecuencia no válida");
        input.style.borderColor = "var(--error-color)";
        return false;
    }
    
    if (value < MIN_FREQ) {
        errorElement.textContent = `Mínimo: ${MIN_FREQ}Hz`;
        input.style.borderColor = "var(--error-color)";
        showError(`Frecuencia demasiado baja (mínimo ${MIN_FREQ}Hz)`);
        return false;
    }
    
    if (isBaseFreq) {
        const lastSemitone = SEMITONES[SEMITONES.length - 1];
        const maxBaseFreq = MAX_FREQ / Math.pow(2, lastSemitone / 12);
        
        if (value > maxBaseFreq) {
            errorElement.textContent = `Máx: ${maxBaseFreq.toFixed(2)}Hz`;
            input.style.borderColor = "var(--error-color)";
            showError(`Frecuencia base demasiado alta (máximo ${maxBaseFreq.toFixed(2)}Hz para evitar superar 20kHz)`);
            return false;
        }
    } else {
        if (value > MAX_FREQ) {
            errorElement.textContent = `Máximo: ${MAX_FREQ}Hz`;
            input.style.borderColor = "var(--error-color)";
            showError(`Frecuencia demasiado alta (máximo ${MAX_FREQ}Hz)`);
            return false;
        }
    }
    
    input.style.borderColor = "var(--neon-red)";
    return true;
}

function showError(message) {
    errorMessage.textContent = message;
    errorPopup.classList.add("show");
    
    setTimeout(() => {
        errorPopup.classList.remove("show");
    }, 3000);
}

function playNote(keyCode) {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = audioContext.createGain();
        masterGain.connect(audioContext.destination);
        masterGain.gain.value = parseFloat(masterVolumeSlider.value);
        
        initializeAudioAnalyzers();
    }
    
    if (activeVoices.has(keyCode)) return;
    
    const keyIndex = Array.from(pianoKeys).findIndex(key => key.dataset.key === keyCode);
    if (keyIndex === -1) return;
    
    const frequency = calculateFrequency(SEMITONES[keyIndex]);
    
    if (frequency < MIN_FREQ || frequency > MAX_FREQ) {
        showError("Frecuencia fuera de rango permitido");
        return;
    }
    
    try {
        const voice = new Voice(frequency, keyCode);
        activeVoices.set(keyCode, voice);
        
        const keyElement = document.querySelector(`[data-key="${keyCode}"]`);
        
        const noteName = getNoteNameFromFrequency(frequency);
        currentNoteDisplay.textContent = noteName;
        currentFreqDisplay.textContent = `${frequency.toFixed(2)} Hz`;
        
        keyElement.classList.add("active");
    } catch (error) {
        console.error("Error al crear voz:", error);
        showError("Error al tocar nota");
    }
}

function stopNote(keyCode) {
    const voice = activeVoices.get(keyCode);
    if (voice) {
        voice.stop();
        activeVoices.delete(keyCode);
    }
    
    const keyElement = document.querySelector(`[data-key="${keyCode}"]`);
    if (keyElement) {
        keyElement.classList.remove("active");
    }
    
    if (activeVoices.size === 0) {
        currentNoteDisplay.textContent = "--";
        currentFreqDisplay.textContent = "-- Hz";
    }
}

// ============================================
// IMPLEMENTACIÓN DE EFECTOS LFO
// ============================================

function initializeLFO() {
    if (!audioContext) return;
    
    lfoNodes.oscillator = audioContext.createOscillator();
    lfoNodes.gain = audioContext.createGain();
    
    lfoNodes.oscillator.frequency.value = parseFloat(lfoFreqSlider.value);
    lfoNodes.gain.gain.value = 0;
    
    lfoNodes.oscillator.connect(lfoNodes.gain);
    lfoNodes.oscillator.start();
    
    updateLFOMode();
}

function updateLFOMode() {
    if (!lfoNodes.oscillator || !lfoNodes.gain) return;
    
    const mode = currentLFOMode;
    const depth = parseFloat(lfoDepthSlider.value);
    
    cleanupLFONodes();
    
    lfoNodes.gain.disconnect();
    lfoNodes.gain.gain.value = 0;
    
    if (mode === 'none' || !isLFOEnabled) {
        reconnectAllVoicesToOutput(filterNode && activeFilter !== 'none' ? filterNode : masterGain);
        return;
    }
    
    switch (mode) {
        case 'chorus':
            setupChorusEffect(depth);
            break;
        case 'phaser':
            setupPhaserEffect(depth);
            break;
        case 'tremolo':
            setupTremoloEffect(depth);
            break;
    }
    
    reconnectAllVoicesToEffect();
}

function cleanupLFONodes() {
    if (lfoNodes.delay) {
        lfoNodes.delay.disconnect();
        lfoNodes.delay = null;
    }
    
    if (lfoNodes.filter) {
        lfoNodes.filter.disconnect();
        lfoNodes.filter = null;
    }
    
    if (lfoNodes.modulationGain) {
        lfoNodes.modulationGain.disconnect();
        lfoNodes.modulationGain = null;
    }
}

function setupChorusEffect(depth) {
    lfoNodes.delay = audioContext.createDelay();
    lfoNodes.delay.delayTime.value = 0.005;
    
    const dryGain = audioContext.createGain();
    const wetGain = audioContext.createGain();
    
    dryGain.gain.value = 0.7;
    wetGain.gain.value = 0.3;
    
    lfoNodes.gain.gain.value = depth * 0.004;
    lfoNodes.gain.connect(lfoNodes.delay.delayTime);
    
    if (filterNode && activeFilter !== 'none') {
        dryGain.connect(filterNode);
        wetGain.connect(filterNode);
    } else {
        dryGain.connect(masterGain);
        wetGain.connect(masterGain);
    }
    
    lfoNodes.delay.connect(wetGain);
    lfoNodes.modulationGain = dryGain;
}

function setupPhaserEffect(depth) {
    lfoNodes.filter = audioContext.createBiquadFilter();
    lfoNodes.filter.type = 'allpass';
    lfoNodes.filter.frequency.value = 1000;
    lfoNodes.filter.Q.value = 10;
    
    lfoNodes.gain.gain.value = depth * 800;
    lfoNodes.gain.connect(lfoNodes.filter.frequency);
    
    if (filterNode && activeFilter !== 'none') {
        lfoNodes.filter.connect(filterNode);
    } else {
        lfoNodes.filter.connect(masterGain);
    }
}

function setupTremoloEffect(depth) {
    lfoNodes.modulationGain = audioContext.createGain();
    lfoNodes.modulationGain.gain.value = 1;
    
    const lfoOffset = audioContext.createConstantSource();
    const lfoSum = audioContext.createGain();
    
    lfoOffset.offset.value = 1;
    lfoNodes.gain.gain.value = depth * 0.8;
    
    lfoOffset.start();
    lfoOffset.connect(lfoSum);
    lfoNodes.gain.connect(lfoSum.gain);
    
    lfoSum.connect(lfoNodes.modulationGain.gain);
    
    if (filterNode && activeFilter !== 'none') {
        lfoNodes.modulationGain.connect(filterNode);
    } else {
        lfoNodes.modulationGain.connect(masterGain);
    }
}

function reconnectAllVoicesToEffect() {
    activeVoices.forEach(voice => {
        if (voice.voiceGain) {
            voice.voiceGain.disconnect();
            
            switch(currentLFOMode) {
                case 'chorus':
                    if (lfoNodes.modulationGain) {
                        voice.voiceGain.connect(lfoNodes.modulationGain);
                    }
                    break;
                case 'phaser':
                    if (lfoNodes.filter) {
                        voice.voiceGain.connect(lfoNodes.filter);
                    }
                    break;
                case 'tremolo':
                    if (lfoNodes.modulationGain) {
                        voice.voiceGain.connect(lfoNodes.modulationGain);
                    }
                    break;
                default:
                    voice.connectToFilterOrMaster(voice.voiceGain);
            }
        }
    });
}

// ============================================
// FADER HORIZONTAL PARA LFO MIX
// ============================================

// ============================================
// FADER HORIZONTAL PARA LFO MIX - CORREGIDO Y RÁPIDO
// ============================================

function setupFaderHorizontal() {
    if (!lfoDepthSlider || !faderHorizontalTrack || !faderHorizontalThumb) return;
    
    function updateFaderHorizontal(value) {
        const min = parseFloat(lfoDepthSlider.min);
        const max = parseFloat(lfoDepthSlider.max);
        const percent = ((value - min) / (max - min)) * 100;
        
        // Actualizar valor numérico (INSTANTÁNEO)
        lfoDepthValue.textContent = value.toFixed(2);
        
        // Actualizar posición del thumb (DIRECTO, SIN CSS variables)
        if (faderHorizontalThumb) {
            faderHorizontalThumb.style.left = `${percent}%`;
        }
        
        // Actualizar gradiente del track (CORREGIDO: rojo de izq a der)
        if (faderHorizontalTrack) {
            faderHorizontalTrack.style.background = `linear-gradient(to right, 
                var(--neon-red) 0%, 
                var(--neon-red) ${percent}%, 
                var(--control-bg) ${percent}%, 
                var(--control-bg) 100%)`;
        }
        
        // Actualizar LFO si está activo
        if (isLFOEnabled && currentLFOMode !== 'none') {
            updateLFOMode();
        }
    }
    
    // Evento INPUT para respuesta inmediata
    lfoDepthSlider.addEventListener('input', function(e) {
        updateFaderHorizontal(parseFloat(e.target.value));
    });
    
    // También usar MOUSEMOVE cuando se arrastra
    let isDragging = false;
    
    lfoDepthSlider.addEventListener('mousedown', function() {
        isDragging = true;
    });
    
    document.addEventListener('mouseup', function() {
        isDragging = false;
    });
    
    lfoDepthSlider.addEventListener('mousemove', function(e) {
        if (isDragging) {
            updateFaderHorizontal(parseFloat(e.target.value));
        }
    });
    
    // Para touch devices
    lfoDepthSlider.addEventListener('touchstart', function() {
        isDragging = true;
    });
    
    document.addEventListener('touchend', function() {
        isDragging = false;
    });
    
    lfoDepthSlider.addEventListener('touchmove', function(e) {
        if (isDragging && e.targetTouches[0]) {
            // Para touch, necesitamos calcular la posición manualmente
            const rect = e.target.getBoundingClientRect();
            const touchX = e.targetTouches[0].clientX - rect.left;
            const percent = (touchX / rect.width) * 100;
            const value = min + (percent / 100) * (max - min);
            
            // Limitar el valor
            const limitedValue = Math.max(min, Math.min(max, value));
            lfoDepthSlider.value = limitedValue;
            updateFaderHorizontal(limitedValue);
        }
    });
    
    // Inicializar posición
function setupEventListeners() {
    setupDynamicFaders();
    setupFaderHorizontal();
    
    pianoKeys.forEach(key => {
        const keyCode = key.dataset.key;
        allKeys.push(keyCode);
        
        key.addEventListener("mousedown", (e) => {
            e.preventDefault();
            playNote(keyCode);
        });
        
        key.addEventListener("mouseup", (e) => {
            e.preventDefault();
            stopNote(keyCode);
        });
        
        key.addEventListener("mouseleave", () => {
            if (key.classList.contains("active")) {
                stopNote(keyCode);
            }
        });
        
        key.addEventListener("touchstart", (e) => {
            e.preventDefault();
            playNote(keyCode);
        });
        
        key.addEventListener("touchend", (e) => {
            e.preventDefault();
            stopNote(keyCode);
        });
        
        key.addEventListener("touchcancel", (e) => {
            e.preventDefault();
            stopNote(keyCode);
        });
    });
    
    masterVolumeSlider.addEventListener("input", (e) => {
        const value = parseFloat(e.target.value);
        masterVolumeValue.textContent = value.toFixed(2);
        
        if (masterGain) {
            masterGain.gain.value = value;
        }
    });
    
    showKeysCheckbox.addEventListener("change", () => {
        pianoKeys.forEach(key => {
            if (!showKeysCheckbox.checked) {
                key.classList.add("hide");
            } else {
                key.classList.remove("hide");
            }
        });
    });
    
    waveOptions.forEach(option => {
        option.addEventListener("click", () => {
            const panel = option.closest('.oscillator-panel');
            if (!panel) return;
            
            const panelOptions = panel.querySelectorAll('.wave-option');
            panelOptions.forEach(opt => opt.classList.remove("active"));
            
            option.classList.add("active");
            
            restartActiveVoices();
        });
    });
    
    baseFreqInput.addEventListener("input", () => {
        if (validateFrequencyInput(baseFreqInput, true)) {
            restartActiveVoices();
        }
    });
    
    osc1LevelSlider.addEventListener("input", (e) => {
        const value = parseFloat(e.target.value);
        osc1LevelValue.textContent = value.toFixed(2);
        
        activeVoices.forEach(voice => {
            if (voice.gainNodes[0]) {
                voice.gainNodes[0].gain.value = value;
            }
        });
    });
    
    harmonicToggles.forEach(toggle => {
        toggle.addEventListener("change", () => {
            restartActiveVoices();
        });
    });
    
    harmonicLevels.forEach(slider => {
        slider.addEventListener("input", (e) => {
            const harmonicNum = e.target.dataset.harmonic;
            const value = parseFloat(e.target.value);
            
            if (harmonicValueDisplays[harmonicNum]) {
                harmonicValueDisplays[harmonicNum].textContent = value.toFixed(2);
            }
            
            restartActiveVoices();
        });
    });
    
    osc2FreqInput.addEventListener("input", () => {
        if (validateFrequencyInput(osc2FreqInput, false)) {
            restartActiveVoices();
        }
    });
    
    osc2LevelSlider.addEventListener("input", (e) => {
        const value = parseFloat(e.target.value);
        osc2LevelValue.textContent = value.toFixed(2);
        
        activeVoices.forEach(voice => {
            if (voice.oscillators.length > 1 && voice.gainNodes[1]) {
                voice.gainNodes[1].gain.value = value;
            }
        });
    });
    
    osc2HarmonicRadios.forEach(radio => {
        radio.addEventListener("change", (e) => {
            const selectedValue = e.target.value;
            
            Object.keys(osc2HarmonicLevels).forEach(key => {
                const slider = osc2HarmonicLevels[key];
                if (slider) {
                    slider.disabled = true;
                }
            });
            
            if (selectedValue !== "none" && osc2HarmonicLevels[selectedValue]) {
                osc2HarmonicLevels[selectedValue].disabled = false;
            }
            
            restartActiveVoices();
        });
    });
    
    Object.keys(osc2HarmonicLevels).forEach(key => {
        const slider = osc2HarmonicLevels[key];
        if (slider) {
            slider.addEventListener("input", (e) => {
                const value = parseFloat(e.target.value);
                
                if (osc2HarmonicValueDisplays[key]) {
                    osc2HarmonicValueDisplays[key].textContent = value.toFixed(2);
                }
                
                restartActiveVoices();
            });
        }
    });
    
    lfoOnCheckbox.addEventListener("change", () => {
        isLFOEnabled = lfoOnCheckbox.checked;
        
        if (isLFOEnabled && !lfoNodes.oscillator) {
            initializeLFO();
        }
        
        updateLFOMode();
    });
    
    effectButtons.forEach(button => {
        button.addEventListener("click", () => {
            effectButtons.forEach(btn => btn.classList.remove("active"));
            
            button.classList.add("active");
            
            currentLFOMode = button.dataset.effect;
            
            updateLFOMode();
        });
    });
    
    lfoFreqSlider.addEventListener("input", (e) => {
        const value = parseFloat(e.target.value);
        lfoFreqValue.textContent = `${value.toFixed(1)} Hz`;
        
        if (lfoNodes.oscillator) {
            lfoNodes.oscillator.frequency.value = value;
        }
    });
    
    filterOptions.forEach(option => {
        option.addEventListener("click", () => {
            const filterType = option.dataset.filter;
            
            if (filterType === activeFilter && option.classList.contains("active")) {
                return;
            }
            
            filterOptions.forEach(opt => opt.classList.remove("active"));
            
            option.classList.add("active");
            activeFilter = filterType;
            
            setupFilter();
        });
    });
    
    filterFreqSlider.addEventListener("input", (e) => {
        filterFreqValue = parseFloat(e.target.value);
        
        if (filterFreqValue >= 1000) {
            filterFreqValueDisplay.textContent = `${(filterFreqValue / 1000).toFixed(1)} kHz`;
        } else {
            filterFreqValueDisplay.textContent = `${Math.round(filterFreqValue)} Hz`;
        }
        
        updateFilterFrequency();
    });
    
    document.addEventListener("keydown", (e) => {
        const key = e.key.toLowerCase();
        if (allKeys.includes(key)) {
            e.preventDefault();
            playNote(key);
        }
    });
    
    document.addEventListener("keyup", (e) => {
        const key = e.key.toLowerCase();
        if (allKeys.includes(key)) {
            e.preventDefault();
            stopNote(key);
        }
    });
    
    window.addEventListener("blur", () => {
        const currentKeys = Array.from(activeVoices.keys());
        currentKeys.forEach(key => stopNote(key));
    });
    
    pianoKeys.forEach(key => {
        key.addEventListener("contextmenu", (e) => {
            e.preventDefault();
        });
    });
    
    window.addEventListener("resize", () => {
        if (waveformCanvas && spectrumCanvas) {
            waveformCanvas.width = waveformCanvas.offsetWidth;
            waveformCanvas.height = waveformCanvas.offsetHeight;
            spectrumCanvas.width = spectrumCanvas.offsetWidth;
            spectrumCanvas.height = spectrumCanvas.offsetHeight;
        }
    });
}

function setupDynamicFaders() {
    const sliders = document.querySelectorAll('input[type="range"]:not(.knob-lfo-mix)');
    
    sliders.forEach(slider => {
        updateSliderProgress(slider);
        
        slider.addEventListener('input', function() {
            updateSliderProgress(this);
        });
    });
}

function updateSliderProgress(slider) {
    const value = parseFloat(slider.value);
    const min = parseFloat(slider.min);
    const max = parseFloat(slider.max);
    const percent = ((value - min) / (max - min)) * 100;
    
    slider.style.setProperty('--slider-percent', `${percent}%`);
}

function restartActiveVoices() {
    const currentKeys = Array.from(activeVoices.keys());
    currentKeys.forEach(key => {
        stopNote(key);
        setTimeout(() => playNote(key), 50);
    });
}

// ============================================
// INICIALIZACIÓN
// ============================================

function initialize() {
    console.log("Inicializando MOONWALKER 101...");
    
    try {
        const sliders = document.querySelectorAll('input[type="range"]:not(.knob-lfo-mix)');
        sliders.forEach(slider => {
            updateSliderProgress(slider);
        });
        
        masterVolumeValue.textContent = masterVolumeSlider.value;
        osc1LevelValue.textContent = osc1LevelSlider.value;
        osc2LevelValue.textContent = osc2LevelSlider.value;
        lfoFreqValue.textContent = `${parseFloat(lfoFreqSlider.value).toFixed(1)} Hz`;
        lfoDepthValue.textContent = parseFloat(lfoDepthSlider.value).toFixed(2);
        
        filterFreqValueDisplay.textContent = "1000 Hz";
        
        harmonicLevels.forEach(slider => {
            const harmonicNum = slider.dataset.harmonic;
            const valueDisplay = harmonicValueDisplays[harmonicNum];
            if (valueDisplay) {
                valueDisplay.textContent = parseFloat(slider.value).toFixed(2);
            }
        });
        
        Object.keys(osc2HarmonicLevels).forEach(key => {
            const slider = osc2HarmonicLevels[key];
            const valueDisplay = osc2HarmonicValueDisplays[key];
            if (slider && valueDisplay) {
                valueDisplay.textContent = parseFloat(slider.value).toFixed(2);
            }
        });
        
        validateFrequencyInput(baseFreqInput, true);
        validateFrequencyInput(osc2FreqInput, false);
        
        setupFilter();
        setupFaderHorizontal();
        setupEventListeners();
        
        console.log("MOONWALKER 101 inicializado exitosamente");
        
    } catch (error) {
        console.error("Error durante la inicialización:", error);
        showError("Error al inicializar el sintetizador");
    }
}

// ============================================
// INICIAR LA APLICACIÓN
// ============================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    initialize();
}

// Exportar funciones para depuración
if (typeof window !== 'undefined') {
    window.Moonwalker101 = {
        playNote,
        stopNote,
        calculateFrequency,
        getNoteNameFromFrequency,
        getActiveVoices: () => activeVoices.size,
        getAudioContext: () => audioContext,
        getLFOMode: () => currentLFOMode,
        isLFOEnabled: () => isLFOEnabled,
        getActiveFilter: () => activeFilter
    };
}