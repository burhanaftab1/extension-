# VoiceDraft Chrome Extension

Turn your spoken thoughts and personal context into polished, first-person answers for any input field on the web—instantly.

## Features

- 🎤 **Voice Recording**: Press Cmd+Shift+M to record up to 45 seconds of speech
- 🧠 **AI-Powered Drafting**: Generate polished, contextual responses using OpenAI GPT
- 📝 **Multiple Variants**: Get concise, standard, and detailed versions of your response  
- 🎯 **Smart Context**: Analyzes the webpage and input field for relevant responses
- 📚 **Personal Learning**: Learns your writing style over time from accepted drafts
- 🔒 **Privacy First**: All data stored locally, no cloud sync by default
- ⚡ **Instant Insertion**: One-click insertion with regenerate and edit options

## Installation

### From Source (Developer Mode)

1. Clone or download this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. Grant necessary permissions when prompted

### Setup

1. Click the VoiceDraft extension icon to open the popup
2. Go to Options to configure your settings:
   - Add your OpenAI API key (required for AI features)
   - Configure speech recognition preferences
   - Adjust formality and style preferences

## Usage

### Basic Voice Input

1. Navigate to any website with text fields (forms, comment boxes, etc.)
2. Focus on a text input field
3. Press **Cmd+Shift+M** (Mac) or **Ctrl+Shift+M** (Windows) to start recording
4. Speak naturally for up to 45 seconds
5. Review the generated drafts in the inline UI
6. Click "Insert" to add your chosen draft to the field

### Using the Popup

1. Click the VoiceDraft extension icon
2. Click the microphone button to start recording
3. The recording will be processed when you focus on a text field

## Configuration

### Speech Recognition

- **Web Speech API**: Free, works offline, good accuracy
- **Recording Timeout**: 45 seconds maximum
- **Hotkey**: Cmd+Shift+M (Mac) or Ctrl+Shift+M (Windows)

### AI Generation

- **Provider**: OpenAI GPT-3.5/4 or custom API
- **API Key**: Required for AI features (stored locally)
- **Style Learning**: Adapts to your writing patterns over time

## Troubleshooting

### Recording Issues

- **No microphone access**: Check Chrome's site permissions
- **Poor recognition**: Speak clearly and at moderate pace
- **Not working on HTTPS**: Web Speech API requires secure contexts

### AI Generation Issues

- **No drafts generated**: Check your OpenAI API key in Options
- **Error messages**: Verify API key and internet connection

### General Issues

- **Extension not working**: Reload extension in chrome://extensions/
- **Hotkey not working**: Check for conflicting shortcuts
- **Can't find text fields**: Works with input, textarea, and contenteditable elements

## Privacy & Security

- **Local First**: No data leaves your device without explicit configuration
- **API Keys**: Stored locally, only sent to chosen AI provider
- **No Tracking**: Extension doesn't collect usage analytics
- **Full Control**: All data stays on your device

## Development

### Project Structure

