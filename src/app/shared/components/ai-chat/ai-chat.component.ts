import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../auth/auth.service';
import { MoroccoAiService, MoroccoAiResponse } from '../../../core/services/morocco-ai.service';

interface Message {
  text: string;
  sender: 'user' | 'ai';
  timestamp: Date;
}

@Component({
  selector: 'app-ai-chat',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="chat-container">
      <div class="chat-header">
        <h3>💬 Assistant IA Maroc</h3>
        <p class="subtitle">Posez vos questions sur les lieux et attractions au Maroc</p>
      </div>

      <div class="chat-messages">
        <div *ngFor="let message of messages" [class]="'message message-' + message.sender">
          <div class="message-content">
            <p>{{ message.text }}</p>
            <small class="message-time">{{ message.timestamp | date: 'short' }}</small>
          </div>
        </div>
        <div *ngIf="loading" class="message message-ai">
          <div class="message-content">
            <div class="typing-indicator">
              <span></span><span></span><span></span>
            </div>
          </div>
        </div>
      </div>

      <form [formGroup]="messageForm" (ngSubmit)="sendMessage()" class="chat-input-form">
        <div class="input-group">
          <input
            type="text"
            class="form-control"
            placeholder="Tapez votre message..."
            formControlName="message"
            [disabled]="loading"
          />
          <button class="btn btn-primary" type="submit" [disabled]="!messageForm.valid || loading">
            Envoyer
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .chat-container {
      display: flex;
      flex-direction: column;
      height: 600px;
      border: 1px solid #ddd;
      border-radius: 8px;
      background: white;
      overflow: hidden;
    }

    .chat-header {
      padding: 15px 20px;
      border-bottom: 1px solid #ddd;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }

    .chat-header h3 {
      margin: 0;
      font-size: 1.2rem;
    }

    .subtitle {
      margin: 5px 0 0 0;
      font-size: 0.85rem;
      opacity: 0.9;
    }

    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 15px;
    }

    .message {
      display: flex;
      animation: slideIn 0.3s ease-in-out;
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .message-user {
      justify-content: flex-end;
    }

    .message-ai {
      justify-content: flex-start;
    }

    .message-content {
      max-width: 70%;
      padding: 10px 15px;
      border-radius: 10px;
      word-wrap: break-word;
    }

    .message-user .message-content {
      background: #667eea;
      color: white;
      border-bottom-right-radius: 0;
    }

    .message-ai .message-content {
      background: #f0f0f0;
      color: #333;
      border-bottom-left-radius: 0;
    }

    .message-content p {
      margin: 0 0 5px 0;
    }

    .message-time {
      font-size: 0.75rem;
      opacity: 0.7;
    }

    .typing-indicator {
      display: flex;
      gap: 4px;
      align-items: center;
      height: 20px;
    }

    .typing-indicator span {
      width: 8px;
      height: 8px;
      background: #999;
      border-radius: 50%;
      animation: typing 1.4s infinite;
    }

    .typing-indicator span:nth-child(2) {
      animation-delay: 0.2s;
    }

    .typing-indicator span:nth-child(3) {
      animation-delay: 0.4s;
    }

    @keyframes typing {
      0%, 60%, 100% { opacity: 0.5; }
      30% { opacity: 1; }
    }

    .chat-input-form {
      padding: 15px 20px;
      border-top: 1px solid #ddd;
    }

    .input-group {
      display: flex;
      gap: 10px;
    }

    .input-group input {
      flex: 1;
    }

    .btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  `]
})
export class AiChatComponent implements OnInit {
  private readonly aiService = inject(MoroccoAiService);
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  messageForm: FormGroup;
  messages: Message[] = [];
  loading = false;

  constructor() {
    this.messageForm = this.fb.group({
      message: ['', [Validators.required, Validators.minLength(1)]]
    });
  }

  ngOnInit(): void {
    // Initial greeting message
    this.messages.push({
      text: '👋 Bienvenue! Je suis votre assistant IA pour découvrir les lieux merveilleux au Maroc. Comment puis-je vous aider?',
      sender: 'ai',
      timestamp: new Date()
    });
  }

  sendMessage(): void {
    if (!this.messageForm.valid || this.loading) return;

    const userMessage = this.messageForm.get('message')?.value?.trim();
    if (!userMessage) return;

    // Add user message to chat
    this.messages.push({
      text: userMessage,
      sender: 'user',
      timestamp: new Date()
    });

    // Clear input
    this.messageForm.reset();
    this.loading = true;

    // Send to AI service
    this.aiService.askQuestion(userMessage).subscribe({
      next: (response: MoroccoAiResponse) => {
        const aiResponse = response.answer || response.response || response.message || 'Je n\'ai pas pu traiter votre question';
        this.messages.push({
          text: aiResponse,
          sender: 'ai',
          timestamp: new Date()
        });
        this.loading = false;
        this.scrollToBottom();
      },
      error: (err) => {
        console.error(err);
        this.messages.push({
          text: 'Désolé, une erreur est survenue. Veuillez réessayer.',
          sender: 'ai',
          timestamp: new Date()
        });
        this.loading = false;
      }
    });
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const chatMessages = document.querySelector('.chat-messages');
      if (chatMessages) {
        chatMessages.scrollTop = chatMessages.scrollHeight;
      }
    }, 100);
  }
}
