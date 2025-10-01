// VoiceDraft Content Script
// Handles DOM interaction, field detection, and inline UI

class VoiceDraftContent {
    constructor() {
        this.currentField = null;
        this.inlineUI = null;
        this.isRecording = false;
        this.currentDrafts = null;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.observeDOM();
        console.log('VoiceDraft content script loaded');
    }

    setupEventListeners() {
        // Listen for focus events on input fields
        document.addEventListener('focusin', (e) => {
            if (this.isInputField(e.target)) {
                this.handleFieldFocus(e.target);
            }
        });

        document.addEventListener('focusout', (e) => {
            if (this.isInputField(e.target)) {
                this.handleFieldBlur(e.target);
            }
        });

        // Listen for keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.code === 'KeyM') {
                e.preventDefault();
                this.handleToggleRecord();
            }
        });

        // Listen for messages from background script
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true;
        });
    }

    observeDOM() {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const fields = node.querySelectorAll('input, textarea, [contenteditable]');
                        // Set up any new fields if needed
                    }
                });
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    isInputField(element) {
        if (!element || !element.tagName) return false;
        
        const tag = element.tagName.toLowerCase();
        
        if (tag === 'input') {
            const type = element.type?.toLowerCase();
            return ['text', 'email', 'password', 'search', 'url', 'tel'].includes(type) || !type;
        }
        
        if (tag === 'textarea') return true;
        if (element.contentEditable === 'true') return true;
        
        return false;
    }

    handleFieldFocus(field) {
        console.log('Field focused:', field);
        this.currentField = field;
        field.classList.add('voicedraft-ready');
        this.showFieldHint(field);
    }

    handleFieldBlur(field) {
        if (field === this.currentField) {
            field.classList.remove('voicedraft-ready');
            this.hideFieldHint();
            
            setTimeout(() => {
                if (this.currentField === field && !this.isRecording) {
                    this.currentField = null;
                }
            }, 2000);
        }
    }

    async handleToggleRecord() {
        if (!this.currentField) {
            this.currentField = document.activeElement;
            if (!this.isInputField(this.currentField)) {
                this.showError('Please focus on a text field first');
                return;
            }
        }

        if (this.isRecording) {
            await this.stopRecording();
        } else {
            await this.startRecording();
        }
    }

    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.type) {
                case 'TOGGLE_RECORD':
                    await this.handleToggleRecord();
                    sendResponse({ success: true });
                    break;

                case 'ACTION_CLICKED':
                    this.showStatus('Extension is active. Focus a field and press Cmd+Shift+M');
                    sendResponse({ success: true });
                    break;

                case 'INSERT_TEXT':
                    this.insertText(message.text);
                    sendResponse({ success: true });
                    break;

                case 'SHOW_DRAFTS':
                    this.showInlineUI(message.drafts);
                    sendResponse({ success: true });
                    break;

                default:
                    sendResponse({ success: false, error: 'Unknown message type' });
            }
        } catch (error) {
            console.error('Content script error:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async startRecording() {
        if (!this.currentField) return;

        console.log('Starting recording...');
        this.isRecording = true;
        
        this.showRecordingIndicator();
        
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            
            if (!SpeechRecognition) {
                throw new Error('Speech recognition not supported in this browser');
            }
            
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = true;
            this.recognition.interimResults = true;
            this.recognition.lang = 'en-US';
            
            let finalTranscript = '';
            let timeout;
            
            this.recognition.onresult = (event) => {
                let interimTranscript = '';
                
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const transcript = event.results[i][0].transcript;
                    
                    if (event.results[i].isFinal) {
                        finalTranscript += transcript;
                    } else {
                        interimTranscript += transcript;
                    }
                }
                
                this.updateRecordingIndicator(finalTranscript + interimTranscript);
                
                clearTimeout(timeout);
                timeout = setTimeout(() => {
                    this.recognition.stop();
                }, 3000);
            };
            
            this.recognition.onend = async () => {
                console.log('Recording ended, transcript:', finalTranscript);
                
                stream.getTracks().forEach(track => track.stop());
                
                this.isRecording = false;
                this.hideRecordingIndicator();
                
                if (finalTranscript.trim()) {
                    await this.processTranscript(finalTranscript.trim());
                } else {
                    this.showError('No speech detected. Please try again.');
                }
            };
            
            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                this.isRecording = false;
                this.hideRecordingIndicator();
                
                stream.getTracks().forEach(track => track.stop());
                
                let errorMessage = 'Speech recognition failed';
                switch (event.error) {
                    case 'not-allowed':
                        errorMessage = 'Microphone permission denied';
                        break;
                    case 'no-speech':
                        errorMessage = 'No speech detected';
                        break;
                }
                
                this.showError(errorMessage);
            };
            
            this.recognition.start();
            
            setTimeout(() => {
                if (this.recognition && this.isRecording) {
                    this.recognition.stop();
                }
            }, 45000);
            
        } catch (error) {
            console.error('Failed to start recording:', error);
            this.isRecording = false;
            this.hideRecordingIndicator();
            this.showError('Failed to start recording: ' + error.message);
        }
    }

    async stopRecording() {
        if (this.recognition) {
            this.recognition.stop();
        }
    }

    async processTranscript(transcript) {
        console.log('Processing transcript:', transcript);
        
        this.showProcessingIndicator();
        
        try {
            const fieldMeta = this.getFieldMeta(this.currentField);
            const contextPack = [];
            
            const response = await chrome.runtime.sendMessage({
                type: 'PIPELINE_RUN',
                payload: {
                    transcript,
                    fieldMeta,
                    contextPack
                }
            });
            
            if (response.success) {
                this.currentDrafts = response.result;
                this.showInlineUI(response.result);
            } else {
                throw new Error(response.error || 'Failed to generate draft');
            }
            
        } catch (error) {
            console.error('Error processing transcript:', error);
            this.showError('Failed to generate draft: ' + error.message);
        } finally {
            this.hideProcessingIndicator();
        }
    }

    getFieldMeta(field) {
        const rect = field.getBoundingClientRect();
        
        let label = '';
        if (field.id) {
            const labelEl = document.querySelector(`label[for="${field.id}"]`);
            if (labelEl) label = labelEl.textContent.trim();
        }
        
        if (!label) {
            label = field.getAttribute('aria-label') || 
                   field.getAttribute('placeholder') || 
                   field.getAttribute('title') || '';
        }
        
        let nearby = '';
        const parent = field.closest('form, .form, [role="form"]') || 
                      field.parentElement;
        if (parent) {
            nearby = parent.textContent.slice(0, 600);
        }
        
        return {
            tag: field.tagName.toLowerCase(),
            type: field.type || '',
            label,
            placeholder: field.placeholder || '',
            maxLen: parseInt(field.maxLength) || undefined,
            isContentEditable: field.contentEditable === 'true',
            nearby,
            url: window.location.href,
            title: document.title,
            position: { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
        };
    }

    showInlineUI(drafts) {
        this.hideInlineUI();
        
        if (!this.currentField) return;
        
        const rect = this.currentField.getBoundingClientRect();
        
        this.inlineUI = document.createElement('div');
        this.inlineUI.className = 'voicedraft-inline-ui';
        
        this.inlineUI.innerHTML = `
            <div class="voicedraft-drafts">
                <div class="voicedraft-draft-option" data-type="concise">
                    <div class="voicedraft-draft-label">Concise</div>
                    <div class="voicedraft-draft-text">${this.escapeHtml(drafts.concise)}</div>
                </div>
                <div class="voicedraft-draft-option voicedraft-draft-primary" data-type="primary">
                    <div class="voicedraft-draft-label">Standard</div>
                    <div class="voicedraft-draft-text">${this.escapeHtml(drafts.primary)}</div>
                </div>
                <div class="voicedraft-draft-option" data-type="detailed">
                    <div class="voicedraft-draft-label">Detailed</div>
                    <div class="voicedraft-draft-text">${this.escapeHtml(drafts.detailed)}</div>
                </div>
            </div>
            <div class="voicedraft-actions">
                <button class="voicedraft-btn voicedraft-btn-primary" data-action="insert">Insert</button>
                <button class="voicedraft-btn" data-action="regenerate">Regenerate</button>
                <button class="voicedraft-btn" data-action="copy">Copy</button>
                <button class="voicedraft-btn voicedraft-btn-close" data-action="close">×</button>
            </div>
        `;
        
        this.inlineUI.style.position = 'fixed';
        this.inlineUI.style.left = rect.left + 'px';
        this.inlineUI.style.top = (rect.top - 10) + 'px';
        this.inlineUI.style.zIndex = '999999';
        
        this.inlineUI.addEventListener('click', (e) => {
            const action = e.target.dataset.action;
            const draftType = e.target.closest('[data-type]')?.dataset.type;
            
            if (action) {
                this.handleUIAction(action, draftType);
            } else if (draftType) {
                this.selectDraftVariant(draftType);
            }
        });
        
        document.body.appendChild(this.inlineUI);
        
        setTimeout(() => {
            this.hideInlineUI();
        }, 30000);
    }

    selectDraftVariant(type) {
        const options = this.inlineUI.querySelectorAll('.voicedraft-draft-option');
        options.forEach(option => {
            option.classList.remove('voicedraft-draft-primary');
            if (option.dataset.type === type) {
                option.classList.add('voicedraft-draft-primary');
            }
        });
    }

    handleUIAction(action, draftType = 'primary') {
        switch (action) {
            case 'insert':
                this.insertSelectedDraft();
                break;
            case 'copy':
                this.copySelectedDraft();
                break;
            case 'regenerate':
                this.regenerateDrafts();
                break;
            case 'close':
                this.hideInlineUI();
                break;
        }
    }

    insertSelectedDraft() {
        const selected = this.inlineUI.querySelector('.voicedraft-draft-primary');
        if (selected && this.currentDrafts) {
            const type = selected.dataset.type;
            const text = this.currentDrafts[type] || this.currentDrafts.primary;
            this.insertText(text);
            this.hideInlineUI();
            this.storeAcceptance(text, type);
        }
    }

    copySelectedDraft() {
        const selected = this.inlineUI.querySelector('.voicedraft-draft-primary');
        if (selected && this.currentDrafts) {
            const type = selected.dataset.type;
            const text = this.currentDrafts[type] || this.currentDrafts.primary;
            navigator.clipboard.writeText(text).then(() => {
                this.showStatus('Copied to clipboard!');
            });
        }
    }

    insertText(text) {
        if (!this.currentField || !text) return;
        
        console.log('Inserting text:', text);
        
        const field = this.currentField;
        
        if (field.contentEditable === 'true') {
            field.focus();
            document.execCommand('insertText', false, text);
        } else {
            const start = field.selectionStart || 0;
            const end = field.selectionEnd || 0;
            const value = field.value || '';
            
            const newValue = value.slice(0, start) + text + value.slice(end);
            field.value = newValue;
            
            const newPos = start + text.length;
            field.setSelectionRange(newPos, newPos);
            
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
        }
        
        field.focus();
    }

    async storeAcceptance(text, type) {
        try {
            await chrome.runtime.sendMessage({
                type: 'STORE_DRAFT',
                payload: {
                    accepted: true,
                    text,
                    type,
                    timestamp: Date.now()
                }
            });
        } catch (error) {
            console.error('Failed to store acceptance:', error);
        }
    }

    hideInlineUI() {
        if (this.inlineUI) {
            this.inlineUI.remove();
            this.inlineUI = null;
        }
    }

    showFieldHint(field) {
        const hint = document.createElement('div');
        hint.className = 'voicedraft-hint';
        hint.textContent = 'Press Cmd+Shift+M for voice input';
        hint.style.display = 'none';
        
        field.parentNode.insertBefore(hint, field.nextSibling);
        
        setTimeout(() => {
            if (hint.parentNode) {
                hint.remove();
            }
        }, 3000);
    }

    hideFieldHint() {
        const hints = document.querySelectorAll('.voicedraft-hint');
        hints.forEach(hint => hint.remove());
    }

    showRecordingIndicator() {
        this.indicator = document.createElement('div');
        this.indicator.className = 'voicedraft-recording';
        this.indicator.innerHTML = `
            <div class="voicedraft-recording-content">
                <div class="voicedraft-recording-icon">🎤</div>
                <div class="voicedraft-recording-text">Listening...</div>
                <div class="voicedraft-recording-transcript"></div>
            </div>
        `;
        
        this.indicator.style.position = 'fixed';
        this.indicator.style.top = '20px';
        this.indicator.style.right = '20px';
        this.indicator.style.zIndex = '999999';
        
        document.body.appendChild(this.indicator);
    }

    updateRecordingIndicator(transcript) {
        if (this.indicator) {
            const transcriptEl = this.indicator.querySelector('.voicedraft-recording-transcript');
            if (transcriptEl) {
                transcriptEl.textContent = transcript;
            }
        }
    }

    hideRecordingIndicator() {
        if (this.indicator) {
            this.indicator.remove();
            this.indicator = null;
        }
    }

    showProcessingIndicator() {
        this.processingIndicator = document.createElement('div');
        this.processingIndicator.className = 'voicedraft-processing';
        this.processingIndicator.innerHTML = `
            <div class="voicedraft-processing-content">
                <div class="voicedraft-spinner"></div>
                <div class="voicedraft-processing-text">Generating draft...</div>
            </div>
        `;
        
        this.processingIndicator.style.position = 'fixed';
        this.processingIndicator.style.top = '20px';
        this.processingIndicator.style.right = '20px';
        this.processingIndicator.style.zIndex = '999999';
        
        document.body.appendChild(this.processingIndicator);
    }

    hideProcessingIndicator() {
        if (this.processingIndicator) {
            this.processingIndicator.remove();
            this.processingIndicator = null;
        }
    }

    showError(message) {
        const error = document.createElement('div');
        error.className = 'voicedraft-error';
        error.textContent = message;
        
        error.style.position = 'fixed';
        error.style.top = '20px';
        error.style.right = '20px';
        error.style.zIndex = '999999';
        
        document.body.appendChild(error);
        
        setTimeout(() => {
            error.remove();
        }, 5000);
    }

    showStatus(message) {
        const status = document.createElement('div');
        status.className = 'voicedraft-status';
        status.textContent = message;
        
        status.style.position = 'fixed';
        status.style.top = '20px';
        status.style.right = '20px';
        status.style.zIndex = '999999';
        
        document.body.appendChild(status);
        
        setTimeout(() => {
            status.remove();
        }, 3000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize content script
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new VoiceDraftContent());
} else {
    new VoiceDraftContent();
}
