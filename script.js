// ============================================
// MOONWALKER 101 - JavaScript Final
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
const potKnob = document.querySelector(".pot-knob");

// Mensaje de error
const errorPopup = document.getElementById("errorPopup");
const errorMessage = document.getElementById("errorMessage");

// ============================================
// CLASE VOICE - Gestiona cada nota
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
        
        // Conectar con efectos LFO si están activos
        if (isLFOEnabled) {
            this.connectToLFOEffects(voiceGain);
        } else {
            voiceGain.connect(masterGain);
        }
        
        // Envelope de ataque
        const now = audioContext.currentTime;
        voiceGain.gain.setValueAtTime(0, now);
        voiceGain.gain.linearRampToValueAtTime(1, now + ATTACK_TIME);
        
        // Crear osciladores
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
                    voiceGain.connect(masterGain);
                }
                break;
            case 'phaser':
                if (lfoNodes.filter) {
                    voiceGain.connect(lfoNodes.filter);
                } else {
                    voiceGain.connect(masterGain);
                }
                break;
            case 'tremolo':
                if (lfoNodes.modulationGain) {
                    voiceGain.connect(lfoNodes.modulationGain);
                } else {
                    voiceGain.connect(masterGain);
                }
                break;
            default:
                voiceGain.connect(masterGain);
        }
    }
    
    createOscillator1(outputNode) {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        
        // Obtener forma de onda activa
        const activeWave = this.getActiveWaveform(1);
        osc.type = activeWave === "pulse" ? "square" : activeWave;
        
        // Configurar pulse wave si es necesario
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
            
            // Primer elemento (DC) es 0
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
                } catch (e) {
                    // Oscilador ya detenido
                }
            });
            
            this.gainNodes.forEach(gain => {
                try {
                    gain.disconnect();
                } catch (e) {
                    // Nodo ya desconectado
                }
            });
            
            if (this.voiceGain) {
                try {
                    this.voiceGain.disconnect();
                } catch (e) {
                    // Nodo ya desconectado
                }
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
    
    // Limpiar mensaje de error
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
        // Calcular frecuencia máxima permitida para la última tecla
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
        const noteName = keyElement.dataset.note || "Nota";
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
// IMPLEMENTACIÓN DE EFECTOS LFO - CORREGIDA
// ============================================

function initializeLFO() {
    if (!audioContext) return;
    
    // Crear oscilador LFO
    lfoNodes.oscillator = audioContext.createOscillator();
    lfoNodes.gain = audioContext.createGain();
    
    lfoNodes.oscillator.frequency.value = parseFloat(lfoFreqSlider.value);
    lfoNodes.gain.gain.value = 0; // Inicialmente desactivado
    
    lfoNodes.oscillator.connect(lfoNodes.gain);
    lfoNodes.oscillator.start();
    
    // Configurar efecto inicial
    updateLFOMode();
}

function updateLFOMode() {
    if (!lfoNodes.oscillator || !lfoNodes.gain) return;
    
    const mode = currentLFOMode;
    const depth = parseFloat(lfoDepthSlider.value);
    
    // Limpiar conexiones anteriores
    cleanupLFONodes();
    
    // Desconectar LFO de todo
    lfoNodes.gain.disconnect();
    lfoNodes.gain.gain.value = 0;
    
    if (mode === 'none' || !isLFOEnabled) {
        // Reconectar todas las voces directamente al master gain
        reconnectAllVoicesToMaster();
        return;
    }
    
    // Aplicar efecto según modo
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
    
    // Reconectar todas las voces al efecto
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
    console.log("Configurando Chorus con depth:", depth);
    
    // Crear delay para chorus
    lfoNodes.delay = audioContext.createDelay();
    lfoNodes.delay.delayTime.value = 0.005; // Delay base de 5ms
    
    // Crear ganancia para wet/dry mix
    const dryGain = audioContext.createGain();
    const wetGain = audioContext.createGain();
    
    dryGain.gain.value = 0.7; // 70% señal directa
    wetGain.gain.value = 0.3; // 30% señal con efecto
    
    // El LFO modula el tiempo de delay
    lfoNodes.gain.gain.value = depth * 0.004; // Rango de modulación: 0-4ms
    lfoNodes.gain.connect(lfoNodes.delay.delayTime);
    
    // Conectar señal directa
    dryGain.connect(masterGain);
    
    // Conectar señal con efecto
    lfoNodes.delay.connect(wetGain);
    wetGain.connect(masterGain);
    
    // Guardar referencia para conexión de voces
    lfoNodes.modulationGain = dryGain;
}

function setupPhaserEffect(depth) {
    console.log("Configurando Phaser con depth:", depth);
    
    // Crear filtro allpass para phaser
    lfoNodes.filter = audioContext.createBiquadFilter();
    lfoNodes.filter.type = 'allpass';
    lfoNodes.filter.frequency.value = 1000; // Frecuencia central
    lfoNodes.filter.Q.value = 10; // Ancho de banda
    
    // El LFO modula la frecuencia del filtro
    lfoNodes.gain.gain.value = depth * 800; // Rango de modulación: 0-800Hz
    lfoNodes.gain.connect(lfoNodes.filter.frequency);
    
    // Conectar filtro al master gain
    lfoNodes.filter.connect(masterGain);
}

function setupTremoloEffect(depth) {
    console.log("Configurando Tremolo con depth:", depth);
    
    // Tremolo: modulación de amplitud
    lfoNodes.modulationGain = audioContext.createGain();
    lfoNodes.modulationGain.gain.value = 1;
    
    // El LFO modula la ganancia (invertido para que empiece en 1)
    const lfoOffset = audioContext.createConstantSource();
    const lfoSum = audioContext.createGain();
    
    lfoOffset.offset.value = 1;
    lfoNodes.gain.gain.value = depth * 0.8; // Rango de modulación: 0-80%
    
    lfoOffset.start();
    lfoOffset.connect(lfoSum);
    lfoNodes.gain.connect(lfoSum.gain);
    
    lfoSum.connect(lfoNodes.modulationGain.gain);
    lfoNodes.modulationGain.connect(masterGain);
}

function reconnectAllVoicesToEffect() {
    activeVoices.forEach(voice => {
        if (voice.voiceGain) {
            voice.voiceGain.disconnect();
            
            // Reconectar al efecto activo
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
                    voice.voiceGain.connect(masterGain);
            }
        }
    });
}

function reconnectAllVoicesToMaster() {
    activeVoices.forEach(voice => {
        if (voice.voiceGain) {
            voice.voiceGain.disconnect();
            voice.voiceGain.connect(masterGain);
        }
    });
}

// ============================================
// POTENCIÓMETRO PARA MIX
// ============================================

function setupPotentiometer() {
    const potInput = document.querySelector('.pot-input');
    if (!potInput || !potKnob) return;
    
    function updatePotentiometer(value) {
        const percent = (value - parseFloat(potInput.min)) / (parseFloat(potInput.max) - parseFloat(potInput.min));
        const angle = percent * 270 - 135; // -135° a +135°
        
        // Actualizar rotación del knob
        potKnob.style.transform = `rotate(${angle}deg)`;
        
        // Actualizar variable CSS para el ángulo
        document.documentElement.style.setProperty('--pot-angle', percent);
        
        // Actualizar valor numérico
        lfoDepthValue.textContent = value.toFixed(2);
        
        // Actualizar LFO si está activo
        if (isLFOEnabled && currentLFOMode !== 'none') {
            updateLFOMode();
        }
    }
    
    // Evento para el input range oculto
    potInput.addEventListener('input', function(e) {
        const value = parseFloat(e.target.value);
        updatePotentiometer(value);
    });
    
    // Evento para hacer clic y arrastrar en el potenciómetro
    let isDragging = false;
    
    potKnob.addEventListener('mousedown', startDrag);
    potKnob.addEventListener('touchstart', startDrag);
    
    function startDrag(e) {
        e.preventDefault();
        isDragging = true;
        document.addEventListener('mousemove', drag);
        document.addEventListener('touchmove', drag);
        document.addEventListener('mouseup', stopDrag);
        document.addEventListener('touchend', stopDrag);
        
        // Llamar a drag inmediatamente para capturar la posición inicial
        drag(e);
    }
    
    function drag(e) {
        if (!isDragging) return;
        
        e.preventDefault();
        const rect = potKnob.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        let clientX, clientY;
        
        if (e.type.includes('touch')) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        
        // Calcular ángulo desde el centro
        const deltaX = clientX - centerX;
        const deltaY = clientY - centerY;
        let angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);
        
        // Convertir a rango 0-1
        angle += 135; // Mover de -135..135 a 0..270
        angle = Math.max(0, Math.min(270, angle));
        const percent = angle / 270;
        
        // Calcular valor
        const min = parseFloat(potInput.min);
        const max = parseFloat(potInput.max);
        const value = min + percent * (max - min);
        
        // Actualizar input y potenciómetro
        potInput.value = value;
        updatePotentiometer(value);
        
        // Disparar evento input
        potInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    
    function stopDrag() {
        isDragging = false;
        document.removeEventListener('mousemove', drag);
        document.removeEventListener('touchmove', drag);
        document.removeEventListener('mouseup', stopDrag);
        document.removeEventListener('touchend', stopDrag);
    }
    
    // Inicializar posición
    updatePotentiometer(parseFloat(potInput.value));
}

// ============================================
// EVENT LISTENERS
// ============================================

function setupEventListeners() {
    // Configurar faders dinámicos
    setupDynamicFaders();
    
    // Configurar potenciómetro
    setupPotentiometer();
    
    // Teclas del piano
    pianoKeys.forEach(key => {
        const keyCode = key.dataset.key;
        allKeys.push(keyCode);
        
        // Eventos de mouse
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
        
        // Eventos de touch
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
    
    // Volumen master
    masterVolumeSlider.addEventListener("input", (e) => {
        const value = parseFloat(e.target.value);
        masterVolumeValue.textContent = value.toFixed(2);
        
        if (masterGain) {
            masterGain.gain.value = value;
        }
    });
    
    // Mostrar/ocultar teclas
    showKeysCheckbox.addEventListener("change", () => {
        pianoKeys.forEach(key => {
            if (!showKeysCheckbox.checked) {
                key.classList.add("hide");
            } else {
                key.classList.remove("hide");
            }
        });
    });
    
    // Formas de onda con iconos
    waveOptions.forEach(option => {
        option.addEventListener("click", () => {
            // Determinar si es OSC1 o OSC2
            const panel = option.closest('.oscillator-panel');
            if (!panel) return;
            
            // Remover active de todas las opciones del mismo panel
            const panelOptions = panel.querySelectorAll('.wave-option');
            panelOptions.forEach(opt => opt.classList.remove("active"));
            
            // Agregar active a la opción clickeada
            option.classList.add("active");
            
            // Reiniciar voces activas
            restartActiveVoices();
        });
    });
    
    // Frecuencia base
    baseFreqInput.addEventListener("input", () => {
        if (validateFrequencyInput(baseFreqInput, true)) {
            restartActiveVoices();
        }
    });
    
    // Nivel OSC1
    osc1LevelSlider.addEventListener("input", (e) => {
        const value = parseFloat(e.target.value);
        osc1LevelValue.textContent = value.toFixed(2);
        
        // Actualizar voces activas (primer oscilador)
        activeVoices.forEach(voice => {
            if (voice.gainNodes[0]) {
                voice.gainNodes[0].gain.value = value;
            }
        });
    });
    
    // Armónicos OSC1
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
    
    // Frecuencia OSC2
    osc2FreqInput.addEventListener("input", () => {
        if (validateFrequencyInput(osc2FreqInput, false)) {
            restartActiveVoices();
        }
    });
    
    // Nivel OSC2
    osc2LevelSlider.addEventListener("input", (e) => {
        const value = parseFloat(e.target.value);
        osc2LevelValue.textContent = value.toFixed(2);
        
        // Actualizar voces activas (segundo oscilador)
        activeVoices.forEach(voice => {
            // Buscar el gain node del OSC2 (asumimos que es el segundo si existe)
            if (voice.oscillators.length > 1 && voice.gainNodes[1]) {
                voice.gainNodes[1].gain.value = value;
            }
        });
    });
    
    // Armónicos OSC2
    osc2HarmonicRadios.forEach(radio => {
        radio.addEventListener("change", (e) => {
            const selectedValue = e.target.value;
            
            // Habilitar/deshabilitar controles de nivel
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
    
    // Niveles de armónicos OSC2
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
    
    // Efectos LFO
    lfoOnCheckbox.addEventListener("change", () => {
        isLFOEnabled = lfoOnCheckbox.checked;
        
        if (isLFOEnabled && !lfoNodes.oscillator) {
            initializeLFO();
        }
        
        updateLFOMode();
    });
    
    effectButtons.forEach(button => {
        button.addEventListener("click", () => {
            // Remover active de todos los botones
            effectButtons.forEach(btn => btn.classList.remove("active"));
            
            // Agregar active al botón clickeado
            button.classList.add("active");
            
            // Actualizar modo LFO
            currentLFOMode = button.dataset.effect;
            
            // Actualizar efectos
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
    
    // Eventos de teclado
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
    
    // Liberar todas las teclas al perder foco
    window.addEventListener("blur", () => {
        const currentKeys = Array.from(activeVoices.keys());
        currentKeys.forEach(key => stopNote(key));
    });
    
    // Prevenir menú contextual en teclas
    pianoKeys.forEach(key => {
        key.addEventListener("contextmenu", (e) => {
            e.preventDefault();
        });
    });
}

function setupDynamicFaders() {
    // Configurar faders para actualizar la barra de progreso
    const sliders = document.querySelectorAll('input[type="range"]:not(.pot-input)');
    
    sliders.forEach(slider => {
        // Establecer valor inicial
        updateSliderProgress(slider);
        
        // Actualizar en tiempo real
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
    
    // Actualizar variable CSS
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
        // Configurar valores iniciales de sliders
        const sliders = document.querySelectorAll('input[type="range"]:not(.pot-input)');
        sliders.forEach(slider => {
            updateSliderProgress(slider);
        });
        
        // Configurar valores iniciales de displays
        masterVolumeValue.textContent = masterVolumeSlider.value;
        osc1LevelValue.textContent = osc1LevelSlider.value;
        osc2LevelValue.textContent = osc2LevelSlider.value;
        lfoFreqValue.textContent = `${parseFloat(lfoFreqSlider.value).toFixed(1)} Hz`;
        lfoDepthValue.textContent = parseFloat(lfoDepthSlider.value).toFixed(2);
        
        // Configurar valores de armónicos OSC1
        harmonicLevels.forEach(slider => {
            const harmonicNum = slider.dataset.harmonic;
            const valueDisplay = harmonicValueDisplays[harmonicNum];
            if (valueDisplay) {
                valueDisplay.textContent = parseFloat(slider.value).toFixed(2);
            }
        });
        
        // Configurar valores de armónicos OSC2
        Object.keys(osc2HarmonicLevels).forEach(key => {
            const slider = osc2HarmonicLevels[key];
            const valueDisplay = osc2HarmonicValueDisplays[key];
            if (slider && valueDisplay) {
                valueDisplay.textContent = parseFloat(slider.value).toFixed(2);
            }
        });
        
        // Validar frecuencias iniciales
        validateFrequencyInput(baseFreqInput, true);
        validateFrequencyInput(osc2FreqInput, false);
        
        // Configurar event listeners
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

// Esperar a que el DOM esté completamente cargado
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
        getActiveVoices: () => activeVoices.size,
        getAudioContext: () => audioContext,
        getLFOMode: () => currentLFOMode,
        isLFOEnabled: () => isLFOEnabled
    };
}