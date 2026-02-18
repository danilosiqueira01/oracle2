document.addEventListener('DOMContentLoaded', () => {
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const chatArea = document.getElementById('chat-area');
    const typingIndicator = document.getElementById('typing-indicator');
    const newChatBtn = document.getElementById('new-chat-btn');
    const historyList = document.getElementById('history-list');

    // State Management
    let chats = {
        'chat-1': [
            { sender: 'bot', text: 'Olá, Danilo. Sou o Oraculo, seu assistente virtual. Como posso ajudar?', time: new Date() }
        ]
    };
    let activeChatId = 'chat-1';

    // Initialize
    renderChat(activeChatId);
    userInput.focus();

    // Handle Form Submission
    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const message = userInput.value.trim();
        if (message) {
            addMessage(message, 'user');
            userInput.value = '';
            processBotResponse(message);
        }
    });

    function addMessage(text, sender) {
        // Save to state
        if (!chats[activeChatId]) {
            chats[activeChatId] = [];
        }
        const messageTime = new Date();
        chats[activeChatId].push({ sender, text, time: messageTime });

        // Render immediately
        appendMessageToDOM(text, sender, messageTime);
        scrollToBottom();
    }

    function appendMessageToDOM(text, sender, date = new Date()) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('message', sender);

        const contentDiv = document.createElement('div');
        contentDiv.classList.add('message-content');

        // Parse Markdown for bot messages, plain text for user
        if (sender === 'bot') {
            contentDiv.innerHTML = marked.parse(text);
        } else {
            contentDiv.textContent = text;
        }

        const timeDiv = document.createElement('div');
        timeDiv.classList.add('message-time');
        timeDiv.textContent = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;

        messageDiv.appendChild(contentDiv);
        messageDiv.appendChild(timeDiv);

        chatArea.appendChild(messageDiv);
    }

    function renderChat(chatId) {
        activeChatId = chatId;
        chatArea.innerHTML = ''; // Clear current view

        const messages = chats[chatId] || [];
        messages.forEach(msg => {
            appendMessageToDOM(msg.text, msg.sender, msg.time || new Date());
        });

        scrollToBottom();
    }

    // New Chat Functionality
    if (newChatBtn && historyList) {
        newChatBtn.addEventListener('click', () => {
            createStartNewChat();
        });

        // Delegate click for history items
        historyList.addEventListener('click', (e) => {
            const item = e.target.closest('.history-item');
            if (item) {
                // UI Update
                historyList.querySelectorAll('.history-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');

                // Switch Logic
                const chatId = item.getAttribute('data-chat-id');
                if (chatId && chatId !== activeChatId) {
                    renderChat(chatId);
                }
            }
        });
    }

    function createStartNewChat() {
        const newId = `chat-${Date.now()}`;
        chats[newId] = [
            { sender: 'bot', text: 'Nova conversa iniciada. Como posso ser útil?', time: new Date() }
        ];

        // UI Update
        const newItem = document.createElement('div');
        newItem.className = 'history-item';
        newItem.setAttribute('data-chat-id', newId);
        newItem.innerHTML = `
            <span class="history-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg></span>
            <span class="history-text">Nova Conversa</span>
        `;

        historyList.insertBefore(newItem, historyList.firstChild);

        // Switch immediately
        historyList.querySelectorAll('.history-item').forEach(i => i.classList.remove('active'));
        newItem.classList.add('active');
        renderChat(newId);
    }

    // Initial setup for existing HTML items (if any, though we replaced them)
    // Ensure the default item in HTML has data-chat-id="chat-1"
    const defaultItem = historyList.querySelector('.history-item.active');
    if (defaultItem) {
        defaultItem.setAttribute('data-chat-id', 'chat-1');
    }

    function showTypingIndicator() {
        typingIndicator.style.display = 'flex';
        chatArea.appendChild(typingIndicator); // Ensure it's at bottom
        scrollToBottom();
    }

    function hideTypingIndicator() {
        typingIndicator.style.display = 'none';
    }

    function scrollToBottom() {
        chatArea.scrollTop = chatArea.scrollHeight;
    }

    async function processBotResponse(userMessage) {
        showTypingIndicator();

        try {
            const response = await sendMessageToWebhook(userMessage);
            hideTypingIndicator();

            // Assuming n8n returns JSON with a 'text' or 'output' field. 
            // Adjustable based on actual n8n workflow response structure.
            // For now, handling common `{ output: "message" }` or plain text.
            let botText = "Não consegui entender a resposta do servidor.";

            // Handle array response (common from n8n)
            if (Array.isArray(response) && response.length > 0) {
                const firstItem = response[0];
                if (firstItem && firstItem.output) {
                    botText = firstItem.output;
                } else if (firstItem && firstItem.text) {
                    botText = firstItem.text;
                } else if (typeof firstItem === 'string') {
                    botText = firstItem;
                } else {
                    botText = JSON.stringify(firstItem);
                }
            }
            // Handle single object response
            else if (response && response.output) {
                botText = response.output;
            } else if (response && response.text) {
                botText = response.text;
            } else if (typeof response === 'string') {
                botText = response;
            } else if (response && JSON.stringify(response) !== '{}') {
                botText = JSON.stringify(response); // Fallback debug
            }

            addMessage(botText, 'bot');

        } catch (error) {
            hideTypingIndicator();
            console.error('Erro ao enviar mensagem:', error);
            addMessage(`❌ Desculpe, ocorreu um erro ao processar sua mensagem. \n\nDetalhes: \`${error.message}\``, 'bot');
        }
    }

    async function sendMessageToWebhook(message) {
        // Direct connection to n8n (CORS must be enabled on server side or browser security disabled for testing)
        const webhookUrl = 'https://host-01-n8n.hkajsb.easypanel.host/webhook/4c5e2166-6e7f-4e34-bc2b-d0c2ac172d02';

        const response = await fetch(webhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message,
                chatId: activeChatId,
                timestamp: new Date().toISOString()
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status}`);
        }

        // Try to parse JSON, if fails, get text
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.indexOf("application/json") !== -1) {
            return await response.json();
        } else {
            return await response.text();
        }
    }
});
