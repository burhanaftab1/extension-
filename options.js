// VoiceDraft Options Page Script
class VoiceDraftOptions {
    constructor() {
        this.defaultSettings = {
            stt_provider: 'web_speech',
            llm_provider: 'openai',
            llm_api_key: '',
            llm_endpoint: 'https://api.openai.com/v1/chat/completions',
            model: 'gpt-3.5-turbo',
            max_recording_seconds: 45,
            auto_insert: false,
            learning_enabled: true,
            max_words: 180
        };
        
        this.init();
    }

    init() {
        this.setupElements();
        this.setupEventListeners();
        this.loadSettings();
        
        console.log('VoiceDraft options page initialized');
    }

    setupElements() {
        // Status message
        this.statusMessage = document.getElementById('status-message');
        
        // LLM Configuration
        this.llmProvider = document.getElementById('llm-provider');
        this.llmApiKey = document.getElementById('llm-api-key');
        this.llmEndpoint = document.getElementById('llm-endpoint');
        this.llmModel = document.getElementById('llm-model');
        this.testApiBtn = document.getElementById('test-api');
        this.apiTestResult = document.getElementById('api-test-result');
        
        // Speech Recognition
        this.sttProvider = document.getElementById('stt-provider');
        this.autoInsert = document.getElementById('auto-insert');
        this.learningEnabled = document.getElementById('learning-enabled');
        
        // Actions
        this.resetDefaultsBtn = document.getElementById('reset-defaults');
        this.saveSettingsBtn = document.getElementById('save-settings');
    }

    setupEventListeners() {
        // LLM Provider change
        this.llmProvider.addEventListener('change', () => {
            this.updateLLMEndpoint();
        });
        
        // API Test
        this.testApiBtn.addEventListener('click', () => {
            this.testApiConnection();
        });
        
        // Main Actions
        this.resetDefaultsBtn.addEventListener('click', () => {
            this.resetToDefaults();
        });
        
        this.saveSettingsBtn.addEventListener('click', () => {
            this.saveSettings();
        });
        
        // Auto-save on changes
        document.querySelectorAll('input, select, textarea').forEach(element => {
            element.addEventListener('change', () => {
                this.markUnsaved();
            });
        });
    }

    updateLLMEndpoint() {
        const provider = this.llmProvider.value;
        const endpoints = {
            'openai': 'https://api.openai.com/v1/chat/completions',
            'anthropic': 'https://api.anthropic.com/v1/messages',
            'custom': this.llmEndpoint.value || 'https://api.example.com/v1/chat'
        };
        
        if (endpoints[provider]) {
            this.llmEndpoint.value = endpoints[provider];
        }
    }

    async loadSettings() {
        try {
            const { settings } = await chrome.storage.local.get(['settings']);
            const currentSettings = { ...this.defaultSettings, ...settings };
            
            // Load LLM settings
            this.llmProvider.value = currentSettings.llm_provider;
            this.llmApiKey.value = currentSettings.llm_api_key;
            this.llmEndpoint.value = currentSettings.llm_endpoint;
            this.llmModel.value = currentSettings.model;
            
            // Load STT settings
            this.sttProvider.value = currentSettings.stt_provider;
            this.autoInsert.checked = currentSettings.auto_insert;
            this.learningEnabled.checked = currentSettings.learning_enabled;
            
        } catch (error) {
            console.error('Failed to load settings:', error);
            this.showStatus('error', 'Failed to load settings');
        }
    }

    async saveSettings() {
        try {
            const settings = {
                // LLM settings
                llm_provider: this.llmProvider.value,
                llm_api_key: this.llmApiKey.value,
                llm_endpoint: this.llmEndpoint.value,
                model: this.llmModel.value,
                
                // STT settings
                stt_provider: this.sttProvider.value,
                auto_insert: this.autoInsert.checked,
                learning_enabled: this.learningEnabled.checked,
                
                // Default values
                max_recording_seconds: 45,
                max_words: 180
            };
            
            await chrome.storage.local.set({ settings });
            this.showStatus('success', 'Settings saved successfully!');
            this.markSaved();
            
        } catch (error) {
            console.error('Failed to save settings:', error);
            this.showStatus('error', 'Failed to save settings');
        }
    }

    async resetToDefaults() {
        if (!confirm('Are you sure you want to reset all settings to their default values?')) {
            return;
        }
        
        try {
            await chrome.storage.local.set({ settings: this.defaultSettings });
            await this.loadSettings();
            this.showStatus('success', 'Settings reset to defaults');
            
        } catch (error) {
            console.error('Failed to reset settings:', error);
            this.showStatus('error', 'Failed to reset settings');
        }
    }

    async testApiConnection() {
        const apiKey = this.llmApiKey.value;
        const endpoint = this.llmEndpoint.value;
        const model = this.llmModel.value;
        
        if (!apiKey || !endpoint) {
            this.showApiTestResult('error', 'API key and endpoint required');
            return;
        }
        
        this.testApiBtn.disabled = true;
        this.testApiBtn.textContent = 'Testing...';
        this.showApiTestResult('', 'Testing connection...');
        
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: model,
                    messages: [
                        { role: 'user', content: 'Hello, this is a test message.' }
                    ],
                    max_tokens: 10
                })
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.choices && data.choices.length > 0) {
                    this.showApiTestResult('success', '✓ Connection successful');
                } else {
                    this.showApiTestResult('error', 'Unexpected response format');
                }
            } else {
                const errorText = await response.text();
                this.showApiTestResult('error', `Error ${response.status}: ${errorText.slice(0, 100)}`);
            }
            
        } catch (error) {
            console.error('API test failed:', error);
            this.showApiTestResult('error', 'Connection failed: ' + error.message);
        } finally {
            this.testApiBtn.disabled = false;
            this.testApiBtn.textContent = 'Test Connection';
        }
    }

    showApiTestResult(type, message) {
        this.apiTestResult.className = `api-test-result ${type} active`;
        this.apiTestResult.textContent = message;
        
        if (type) {
            setTimeout(() => {
                this.apiTestResult.classList.remove('active');
            }, 5000);
        }
    }

    showStatus(type, message) {
        this.statusMessage.className = `status-message ${type} active`;
        this.statusMessage.textContent = message;
        
        setTimeout(() => {
            this.statusMessage.classList.remove('active');
        }, 5000);
    }

    markUnsaved() {
        this.saveSettingsBtn.textContent = 'Save Settings*';
        this.saveSettingsBtn.classList.add('unsaved');
    }

    markSaved() {
        this.saveSettingsBtn.textContent = 'Save Settings';
        this.saveSettingsBtn.classList.remove('unsaved');
    }
}

// Initialize options page
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new VoiceDraftOptions());
} else {
    new VoiceDraftOptions();
}
