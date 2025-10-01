// VoiceDraft Background Service Worker
// Handles orchestration, hotkeys, and LLM communication

class VoiceDraftBackground {
    constructor() {
        this.setupEventListeners();
        this.initializeStorage();
        console.log('VoiceDraft background service worker initialized');
    }

    setupEventListeners() {
        // Handle extension icon click
        chrome.action?.onClicked.addListener((tab) => {
            this.handleActionClick(tab);
        });

        // Handle keyboard shortcuts
        chrome.commands?.onCommand.addListener((command) => {
            this.handleCommand(command);
        });

        // Handle messages from content scripts and popup
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // Keep the message channel open for async responses
        });

        // Handle installation
        chrome.runtime.onInstalled.addListener(() => {
            this.handleInstall();
        });
    }

    async handleActionClick(tab) {
        console.log('Extension action clicked', tab);
        await this.sendMessageToTab(tab.id, { type: 'ACTION_CLICKED' });
    }

    async handleCommand(command) {
        console.log('Command received:', command);
        
        if (command === 'toggle-record' || command === '_execute_action') {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                await this.sendMessageToTab(tab.id, { type: 'TOGGLE_RECORD' });
            }
        }
    }

    async handleMessage(message, sender, sendResponse) {
        console.log('Message received:', message);

        try {
            switch (message.type) {
                case 'PIPELINE_RUN':
                    const result = await this.runPipeline(message.payload);
                    sendResponse({ success: true, result });
                    break;

                case 'GET_FIELD_CONTEXT':
                    const context = await this.getFieldContext(message.payload);
                    sendResponse({ success: true, context });
                    break;

                case 'STORE_DRAFT':
                    await this.storeDraft(message.payload);
                    sendResponse({ success: true });
                    break;

                default:
                    sendResponse({ success: false, error: 'Unknown message type' });
            }
        } catch (error) {
            console.error('Error handling message:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleInstall() {
        await this.initializeStorage();
        chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
    }

    async initializeStorage() {
        const defaultData = {
            settings: {
                stt_provider: 'web_speech',
                llm_provider: 'openai',
                llm_api_key: '',
                llm_endpoint: 'https://api.openai.com/v1/chat/completions',
                model: 'gpt-3.5-turbo',
                max_recording_seconds: 45,
                auto_insert: false,
                learning_enabled: true,
                max_words: 180
            },
            style_profile: {
                formality: 0.5,
                avg_sentence_words: 16,
                passive_voice: 0.1,
                emoji_rate: 0.0
            }
        };

        const stored = await chrome.storage.local.get(['settings', 'style_profile']);
        
        if (!stored.settings) {
            await chrome.storage.local.set({ settings: defaultData.settings });
        }
        
        if (!stored.style_profile) {
            await chrome.storage.local.set({ style_profile: defaultData.style_profile });
        }
    }

    async runPipeline({ transcript, fieldMeta, contextPack }) {
        console.log('Running pipeline with:', { transcript, fieldMeta, contextPack });

        try {
            const { settings } = await chrome.storage.local.get(['settings']);
            
            if (!settings?.llm_api_key) {
                throw new Error('OpenAI API key not configured. Please add it in the options page.');
            }

            const drafts = await this.callLLM(transcript, fieldMeta, settings);
            
            await this.storeDraft({
                fieldHash: this.hashFieldMeta(fieldMeta),
                question: fieldMeta.label || fieldMeta.placeholder || 'Input field',
                transcript,
                drafts,
                timestamp: Date.now()
            });

            return drafts;

        } catch (error) {
            console.error('Pipeline error:', error);
            throw error;
        }
    }

    async callLLM(transcript, fieldMeta, settings) {
        console.log('Calling LLM with transcript:', transcript);

        const prompt = `You are helping a user convert their spoken words into polished text for a web form field.

Field context: "${fieldMeta.label || fieldMeta.placeholder || 'Text input'}"
Spoken transcript: "${transcript}"

Create 3 versions:
1. Concise (under 50 words)
2. Standard (balanced, natural length)  
3. Detailed (comprehensive but under ${settings.max_words} words)

Respond in JSON format:
{
  "concise": "brief version here",
  "standard": "standard version here", 
  "detailed": "detailed version here"
}`;

        const response = await fetch(settings.llm_endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${settings.llm_api_key}`
            },
            body: JSON.stringify({
                model: settings.model,
                messages: [
                    { role: 'user', content: prompt }
                ],
                temperature: 0.7,
                max_tokens: 500
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`LLM API error: ${response.status} - ${error}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error('No response from LLM');
        }

        try {
            const drafts = JSON.parse(content);
            return {
                primary: drafts.standard || drafts.primary || content,
                concise: drafts.concise || content,
                detailed: drafts.detailed || content,
                variants: [drafts.concise, drafts.standard, drafts.detailed].filter(Boolean)
            };
        } catch (parseError) {
            return {
                primary: content,
                concise: content,
                detailed: content,
                variants: [content]
            };
        }
    }

    async storeDraft(draftData) {
        const { drafts = [] } = await chrome.storage.local.get(['drafts']);
        
        const newDraft = {
            id: `draft_${Date.now()}`,
            ...draftData,
            accepted: false
        };

        drafts.unshift(newDraft);
        
        if (drafts.length > 50) {
            drafts.splice(50);
        }

        await chrome.storage.local.set({ drafts });
    }

    hashFieldMeta(fieldMeta) {
        return btoa(`${fieldMeta.url}_${fieldMeta.label}_${fieldMeta.tag}`).slice(0, 16);
    }

    async sendMessageToTab(tabId, message) {
        try {
            await chrome.tabs.sendMessage(tabId, message);
        } catch (error) {
            console.warn('Failed to send message to tab:', error);
        }
    }
}

// Initialize the background service worker
new VoiceDraftBackground();
