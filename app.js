// Analizador de Cartas Catastrales con Google AI Studio

class CatastralAnalyzer {
    constructor() {
        this.apiKey = '';
        this.systemPrompt = '';
        this.uploadedFiles = [];
        this.maxFiles = 10;
        this.maxTotalSize = 50 * 1024 * 1024; // 50MB
        this.maxSingleFile = 20 * 1024 * 1024; // 20MB
        this.validMimeTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
        
        this.initializeElements();
        this.bindEvents();
        this.loadConfiguration();
        this.setupPDFJS();
    }
    
    initializeElements() {
        // Configuration elements
        this.apiKeyInput = document.getElementById('apiKey');
        this.systemPromptInput = document.getElementById('systemPrompt');
        this.saveConfigBtn = document.getElementById('saveConfig');
        this.configStatus = document.getElementById('configStatus');
        this.toggleApiKeyBtn = document.getElementById('toggleApiKey');
        this.themeToggle = document.getElementById('themeToggle');
        
        // Upload elements
        this.uploadArea = document.getElementById('uploadArea');
        this.fileInput = document.getElementById('fileInput');
        this.fileGallery = document.getElementById('fileGallery');
        this.fileList = document.getElementById('fileList');
        this.fileCount = document.getElementById('fileCount');
        this.clearAllBtn = document.getElementById('clearAllFiles');
        
        // Chat elements
        this.chatMessages = document.getElementById('chatMessages');
        this.messageInput = document.getElementById('messageInput');
        this.analyzeBtn = document.getElementById('analyzeFiles');
        this.clearChatBtn = document.getElementById('clearChat');
        
        // Modal elements
        this.loadingModal = document.getElementById('loadingModal');
        this.loadingText = document.getElementById('loadingText');
        this.progressFill = document.querySelector('.progress-fill');
    }
    
    bindEvents() {
        // Configuration events
        this.saveConfigBtn.addEventListener('click', () => this.saveConfiguration());
        this.toggleApiKeyBtn.addEventListener('click', () => this.toggleApiKeyVisibility());
        this.themeToggle.addEventListener('click', () => this.toggleTheme());
        
        // Upload events - Fixed event binding
        this.uploadArea.addEventListener('click', (e) => {
            e.preventDefault();
            this.fileInput.click();
        });
        
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        
        this.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.uploadArea.classList.add('drag-over');
        });
        
        this.uploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.uploadArea.classList.remove('drag-over');
        });
        
        this.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.uploadArea.classList.remove('drag-over');
            
            const files = Array.from(e.dataTransfer.files);
            this.processFiles(files);
        });
        
        // File management events
        this.clearAllBtn.addEventListener('click', () => this.clearAllFiles());
        
        // Chat events
        this.analyzeBtn.addEventListener('click', () => this.analyzeFiles());
        this.clearChatBtn.addEventListener('click', () => this.clearChat());
        
        // Keyboard events - Fixed chat input
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.analyzeFiles();
            }
        });
        
        // Auto-resize textarea
        this.messageInput.addEventListener('input', () => this.autoResizeTextarea());
        this.systemPromptInput.addEventListener('input', () => this.autoResizeTextarea(this.systemPromptInput));
    }
    
    setupPDFJS() {
        if (typeof pdfjsLib !== 'undefined') {
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
    }
    
    loadConfiguration() {
        try {
            const savedConfig = localStorage.getItem('catastral-analyzer-config');
            if (savedConfig) {
                const config = JSON.parse(savedConfig);
                this.apiKeyInput.value = config.apiKey || '';
                this.systemPromptInput.value = config.systemPrompt || this.systemPromptInput.value;
                
                if (config.apiKey && config.systemPrompt) {
                    this.apiKey = config.apiKey;
                    this.systemPrompt = config.systemPrompt;
                    this.enableInterface();
                    this.showConfigStatus(true);
                }
                
                // Load theme preference
                if (config.theme) {
                    document.documentElement.setAttribute('data-color-scheme', config.theme);
                    this.updateThemeButton(config.theme);
                }
            }
        } catch (error) {
            console.warn('Error loading configuration:', error);
        }
    }
    
    saveConfiguration() {
        const apiKey = this.apiKeyInput.value.trim();
        const systemPrompt = this.systemPromptInput.value.trim();
        
        if (!apiKey) {
            this.showError('Por favor ingresa tu API Key de Google AI Studio');
            this.apiKeyInput.focus();
            return;
        }
        
        if (!systemPrompt) {
            this.showError('Por favor define un System Prompt');
            this.systemPromptInput.focus();
            return;
        }
        
        this.apiKey = apiKey;
        this.systemPrompt = systemPrompt;
        
        // Save to localStorage
        try {
            const currentTheme = document.documentElement.getAttribute('data-color-scheme') || 'light';
            localStorage.setItem('catastral-analyzer-config', JSON.stringify({
                apiKey: apiKey,
                systemPrompt: systemPrompt,
                theme: currentTheme
            }));
        } catch (error) {
            console.warn('Error saving configuration:', error);
        }
        
        this.enableInterface();
        this.showConfigStatus(true);
        this.clearWelcomeMessage();
    }
    
    enableInterface() {
        this.messageInput.disabled = false;
        this.analyzeBtn.disabled = this.uploadedFiles.length === 0;
        this.clearChatBtn.disabled = false;
        this.messageInput.placeholder = "Analiza los documentos adjuntos...";
    }
    
    toggleApiKeyVisibility() {
        const input = this.apiKeyInput;
        const showText = this.toggleApiKeyBtn.querySelector('.show-text');
        const hideText = this.toggleApiKeyBtn.querySelector('.hide-text');
        
        if (input.type === 'password') {
            input.type = 'text';
            showText.classList.add('hidden');
            hideText.classList.remove('hidden');
        } else {
            input.type = 'password';
            showText.classList.remove('hidden');
            hideText.classList.add('hidden');
        }
    }
    
    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-color-scheme') || 'light';
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        
        document.documentElement.setAttribute('data-color-scheme', newTheme);
        this.updateThemeButton(newTheme);
        
        // Save theme preference
        try {
            const savedConfig = JSON.parse(localStorage.getItem('catastral-analyzer-config') || '{}');
            savedConfig.theme = newTheme;
            localStorage.setItem('catastral-analyzer-config', JSON.stringify(savedConfig));
        } catch (error) {
            console.warn('Error saving theme preference:', error);
        }
    }
    
    updateThemeButton(theme) {
        this.themeToggle.textContent = theme === 'dark' ? '☀️ Tema' : '🌙 Tema';
    }
    
    showConfigStatus(success) {
        this.configStatus.classList.remove('hidden');
        const statusDiv = this.configStatus.querySelector('.status');
        
        if (success) {
            statusDiv.className = 'status status--success';
            statusDiv.textContent = '✓ Configuración guardada correctamente';
        } else {
            statusDiv.className = 'status status--error';
            statusDiv.textContent = '✗ Error en la configuración';
        }
        
        setTimeout(() => {
            this.configStatus.classList.add('hidden');
        }, 3000);
    }
    
    clearWelcomeMessage() {
        const welcomeMessage = this.chatMessages.querySelector('.welcome-message');
        if (welcomeMessage) {
            welcomeMessage.remove();
        }
    }
    
    addSystemMessage(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message message--system';
        
        const bubble = document.createElement('div');
        bubble.className = 'message-bubble message-bubble--system';
        bubble.textContent = message;
        
        const timestamp = document.createElement('div');
        timestamp.className = 'message-timestamp';
        timestamp.textContent = new Date().toLocaleTimeString();
        bubble.appendChild(timestamp);
        
        messageDiv.appendChild(bubble);
        this.chatMessages.appendChild(messageDiv);
        
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }
    
    // File handling methods
    handleFileSelect(e) {
        const files = Array.from(e.target.files);
        this.processFiles(files);
        e.target.value = ''; // Reset input
    }
    
    async processFiles(files) {
        if (!files || files.length === 0) return;
        
        // Validate file count
        if (this.uploadedFiles.length + files.length > this.maxFiles) {
            this.showError(`Máximo ${this.maxFiles} archivos permitidos. Actualmente tienes ${this.uploadedFiles.length} archivos.`);
            return;
        }
        
        // Validate total size
        const currentSize = this.uploadedFiles.reduce((total, file) => total + file.size, 0);
        const newFilesSize = files.reduce((total, file) => total + file.size, 0);
        
        if (currentSize + newFilesSize > this.maxTotalSize) {
            this.showError('El tamaño total de archivos excede el límite de 50MB.');
            return;
        }
        
        // Process each file
        for (const file of files) {
            await this.addFile(file);
        }
        
        this.updateFileGallery();
    }
    
    async addFile(file) {
        // Validate file type
        if (!this.validMimeTypes.includes(file.type)) {
            this.showError(`Formato no soportado: ${file.name}. Usa PNG, JPEG, WebP o PDF.`);
            return;
        }
        
        // Validate file size
        if (file.size > this.maxSingleFile) {
            this.showError(`Archivo demasiado grande: ${file.name}. Máximo 20MB por archivo.`);
            return;
        }
        
        const fileData = {
            id: Date.now() + Math.random(),
            file: file,
            name: file.name,
            type: file.type,
            size: file.size,
            preview: null,
            data: null,
            status: 'uploaded'
        };
        
        try {
            // Generate preview and data
            if (file.type.startsWith('image/')) {
                fileData.preview = await this.generateImagePreview(file);
                fileData.data = await this.fileToBase64(file);
            } else if (file.type === 'application/pdf') {
                const { preview, images } = await this.processPDF(file);
                fileData.preview = preview;
                fileData.data = images;
            }
            
            this.uploadedFiles.push(fileData);
        } catch (error) {
            console.error('Error processing file:', error);
            this.showError(`Error procesando archivo: ${file.name}`);
        }
    }
    
    async generateImagePreview(file) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
        });
    }
    
    async fileToBase64(file) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const base64 = e.target.result.split(',')[1];
                resolve(base64);
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
        });
    }
    
    async processPDF(file) {
        try {
            if (typeof pdfjsLib === 'undefined') {
                throw new Error('PDF.js not loaded');
            }
            
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            
            const images = [];
            const numPages = Math.min(pdf.numPages, 5);
            
            // Process first page for preview
            const page = await pdf.getPage(1);
            const scale = 1.5;
            const viewport = page.getViewport({ scale });
            
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            
            await page.render({
                canvasContext: context,
                viewport: viewport
            }).promise;
            
            const preview = canvas.toDataURL();
            
            // Process all pages
            for (let pageNum = 1; pageNum <= numPages; pageNum++) {
                const page = await pdf.getPage(pageNum);
                const viewport = page.getViewport({ scale: 2.0 });
                
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;
                
                await page.render({
                    canvasContext: context,
                    viewport: viewport
                }).promise;
                
                const imageData = canvas.toDataURL().split(',')[1];
                images.push(imageData);
            }
            
            return { preview, images };
        } catch (error) {
            console.error('Error processing PDF:', error);
            this.showError(`Error procesando PDF: ${file.name}`);
            return { preview: null, images: [] };
        }
    }
    
    updateFileGallery() {
        if (this.uploadedFiles.length === 0) {
            this.fileGallery.classList.add('hidden');
            this.updateAnalyzeButton();
            return;
        }
        
        this.fileGallery.classList.remove('hidden');
        this.fileCount.textContent = this.uploadedFiles.length;
        
        this.fileList.innerHTML = '';
        
        this.uploadedFiles.forEach(fileData => {
            const fileElement = this.createFileElement(fileData);
            this.fileList.appendChild(fileElement);
        });
        
        this.updateAnalyzeButton();
    }
    
    createFileElement(fileData) {
        const div = document.createElement('div');
        div.className = `file-item ${fileData.status}`;
        div.setAttribute('data-file-id', fileData.id);
        
        const previewIcon = fileData.type === 'application/pdf' ? '📄' : '🖼️';
        const sizeText = this.formatFileSize(fileData.size);
        
        div.innerHTML = `
            <div class="file-preview">
                ${fileData.preview 
                    ? `<img src="${fileData.preview}" alt="Preview">`
                    : `<div class="file-preview-icon">${previewIcon}</div>`
                }
            </div>
            <div class="file-info">
                <div class="file-name" title="${fileData.name}">${fileData.name}</div>
                <div class="file-meta">
                    <span>${fileData.type.split('/')[1].toUpperCase()}</span>
                    <span>${sizeText}</span>
                </div>
                <div class="file-actions">
                    <button class="file-action-btn delete" title="Eliminar">🗑️</button>
                </div>
            </div>
        `;
        
        // Bind delete event
        const deleteBtn = div.querySelector('.delete');
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.removeFile(fileData.id);
        });
        
        return div;
    }
    
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    clearAllFiles() {
        if (confirm('¿Estás seguro de que quieres eliminar todos los archivos?')) {
            this.uploadedFiles = [];
            this.updateFileGallery();
        }
    }
    
    removeFile(fileId) {
        this.uploadedFiles = this.uploadedFiles.filter(f => f.id !== fileId);
        this.updateFileGallery();
    }
    
    updateAnalyzeButton() {
        this.analyzeBtn.disabled = this.uploadedFiles.length === 0 || !this.apiKey;
    }
    
    async analyzeFiles() {
        if (this.uploadedFiles.length === 0) {
            this.showError('Carga archivos para analizar.');
            return;
        }
        
        if (!this.apiKey) {
            this.showError('Configura tu API key de Google AI Studio primero.');
            return;
        }
        
        const userMessage = this.messageInput.value.trim() || 'Analiza los documentos adjuntos...';
        
        // Add user message
        this.addMessageToChat('user', userMessage);
        this.messageInput.value = '';
        this.autoResizeTextarea();
        
        // Show loading
        this.showLoading(true);
        this.setProgress(10);
        
        try {
            this.setProgress(30);
            this.loadingText.textContent = 'Preparando archivos...';
            
            // Prepare content parts
            const parts = [{ text: userMessage }];
            
            // Process files - try Files API first, fallback to inline_data
            for (const fileData of this.uploadedFiles) {
                this.updateFileStatus(fileData.id, 'processing');
                
                try {
                    // Try Files API upload first
                    const fileUri = await this.uploadToFilesAPI(fileData);
                    if (fileUri) {
                        parts.push({
                            file_data: {
                                mime_type: fileData.type,
                                file_uri: fileUri
                            }
                        });
                    } else {
                        // Fallback to inline_data
                        if (fileData.type === 'application/pdf') {
                            // For PDFs, add each page as separate inline_data
                            if (fileData.data && Array.isArray(fileData.data)) {
                                fileData.data.forEach(pageData => {
                                    parts.push({
                                        inline_data: {
                                            mime_type: 'image/png',
                                            data: pageData
                                        }
                                    });
                                });
                            }
                        } else {
                            if (fileData.data) {
                                parts.push({
                                    inline_data: {
                                        mime_type: fileData.type,
                                        data: fileData.data
                                    }
                                });
                            }
                        }
                    }
                } catch (error) {
                    console.error('Error processing file:', error);
                    this.updateFileStatus(fileData.id, 'error');
                }
            }
            
            this.setProgress(60);
            this.loadingText.textContent = 'Analizando con Gemini...';
            
            // Call Gemini API
            const response = await this.callGeminiAPI(parts);
            
            this.setProgress(90);
            this.loadingText.textContent = 'Completando...';
            
            // Add bot response
            this.addMessageToChat('bot', response);
            
            // Update file statuses
            this.uploadedFiles.forEach(fileData => {
                this.updateFileStatus(fileData.id, 'uploaded');
            });
            
            this.setProgress(100);
        } catch (error) {
            console.error('Error in analysis:', error);
            this.addMessageToChat('bot', `Error en el análisis: ${error.message}`);
            
            // Update file statuses to error
            this.uploadedFiles.forEach(fileData => {
                this.updateFileStatus(fileData.id, 'error');
            });
        }
        
        setTimeout(() => {
            this.showLoading(false);
        }, 500);
    }
    
    async uploadToFilesAPI(fileData) {
        try {
            // Prepare form data
            const formData = new FormData();
            formData.append('file', fileData.file);
            
            // Call Files API
            const response = await fetch(`https://generativelanguage.googleapis.com/upload/v1beta/files?key=${this.apiKey}`, {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                throw new Error(`Files API error: ${response.status}`);
            }
            
            const result = await response.json();
            return result.file?.uri || null;
        } catch (error) {
            console.warn('Files API failed, using inline_data:', error);
            return null;
        }
    }
    
    async callGeminiAPI(parts) {
        const payload = {
            system_instruction: {
                parts: [{ text: this.systemPrompt }]
            },
            contents: [
                {
                    parts: parts
                }
            ]
        };
        
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${this.apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || `API Error: ${response.status}`);
        }
        
        const result = await response.json();
        return result.candidates?.[0]?.content?.parts?.[0]?.text || 'No se pudo obtener respuesta.';
    }
    
    updateFileStatus(fileId, status) {
        const fileData = this.uploadedFiles.find(f => f.id === fileId);
        if (fileData) {
            fileData.status = status;
            this.updateFileGallery();
        }
    }
    
    showLoading(show) {
        if (show) {
            this.loadingModal.classList.remove('hidden');
            this.setProgress(0);
        } else {
            this.loadingModal.classList.add('hidden');
        }
    }
    
    setProgress(percent) {
        this.progressFill.style.width = percent + '%';
    }
    
    addMessageToChat(sender, message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message message--${sender}`;
        
        const bubble = document.createElement('div');
        bubble.className = `message-bubble message-bubble--${sender}`;
        
        const textDiv = document.createElement('div');
        textDiv.textContent = message;
        bubble.appendChild(textDiv);
        
        const timestamp = document.createElement('div');
        timestamp.className = 'message-timestamp';
        timestamp.textContent = new Date().toLocaleTimeString();
        bubble.appendChild(timestamp);
        
        messageDiv.appendChild(bubble);
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }
    
    clearChat() {
        if (confirm('¿Estás seguro de que quieres limpiar todo el chat?')) {
            this.chatMessages.innerHTML = '';
        }
    }
    
    showError(message) {
        // Remove existing error messages
        const existingErrors = document.querySelectorAll('.error-message');
        existingErrors.forEach(error => error.remove());
        
        // Create new error message
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = message;
        
        // Add to config section
        this.configStatus.parentNode.insertBefore(errorDiv, this.configStatus.nextSibling);
        
        // Remove after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.remove();
            }
        }, 5000);
    }
    
    autoResizeTextarea(textarea = null) {
        const element = textarea || this.messageInput;
        element.style.height = 'auto';
        element.style.height = Math.min(element.scrollHeight, 150) + 'px';
    }
}

// Initialize the analyzer when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.analyzer = new CatastralAnalyzer();
});