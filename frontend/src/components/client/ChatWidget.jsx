import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Avatar, Button, Input, message } from 'antd';
import {
  CloseOutlined,
  MessageOutlined,
  MinusOutlined,
  SendOutlined,
  UserOutlined,
  CustomerServiceOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../hooks/useAuth';
import {
  appendMessage,
  chatApi,
  markAdminMessagesRead,
  useGetChatMessagesQuery,
  useSendChatMessageMutation,
} from '../../services/chatApi';
import { emitRealtime, useRealtimeEvent } from '../../hooks/useRealtimeEvent';

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ChatWidget() {
  const { isLoggedIn, role } = useAuth();
  const isClient = isLoggedIn && role === 'CLIENT';

  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const listRef = useRef(null);
  const isTypingRef = useRef(false);

  const dispatch = useDispatch();
  const { data: messages = [], error } = useGetChatMessagesQuery(undefined, {
    skip: !isClient,
  });

  const [sendMessage, { isLoading: isSending }] = useSendChatMessageMutation();

  // A new admin reply arrives over the socket and goes straight into the cache.
  const handleChatMessage = useCallback(
    (incoming) => {
      dispatch(
        chatApi.util.updateQueryData('getChatMessages', undefined, (draft) =>
          appendMessage(draft, incoming),
        ),
      );
    },
    [dispatch],
  );
  useRealtimeEvent('chat:message', handleChatMessage, isClient);

  const hasUnreadFromAdmin = messages.some(
    (msg) => msg.senderRole === 'ADMIN' && !msg.readByClient,
  );

  // When the panel is open, tell the server the admin replies were seen.
  useEffect(() => {
    if (!open || !hasUnreadFromAdmin) return;

    emitRealtime('chat:read');
    dispatch(
      chatApi.util.updateQueryData('getChatMessages', undefined, markAdminMessagesRead),
    );
  }, [open, hasUnreadFromAdmin, dispatch]);

  // Keep the newest message in view while the panel is open.
  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);
  const stopTyping = useCallback(() => {
    if (isTypingRef.current) {
      emitRealtime('chat:stop-typing');
      isTypingRef.current = false;
    }
  }, []);
  const handleTextChange = (value) => {
    setText(value);
    if (!value.trim()) {
      stopTyping();
      return;
    }
    if (!isTypingRef.current) {
      emitRealtime('chat:typing');
      isTypingRef.current = true;
    }
  };

  if (!isClient) return null;

  const handleSend = async () => {
    const body = text.trim();
    if (!body) return;
    stopTyping();

    try {
      await sendMessage(body).unwrap();
      setText('');
    } catch (requestError) {
      message.error(requestError?.data?.message || 'Message could not be sent');
    }
  };

  return (
    <div className="chat-widget">
      {open && (
        <div className="chat-panel" role="dialog" aria-label="Chat with us">
          <div className="chat-panel-header">
            <div className="chat-panel-title">
              <span className="chat-panel-icon">
                <MessageOutlined />
              </span>
              <span>Chat with us</span>
            </div>
            <div className="chat-panel-actions">
              <Button
                type="text"
                size="small"
                icon={<MinusOutlined />}
                aria-label="Minimize chat"
                onClick={() => setOpen(false)}
              />
              <Button
                type="text"
                size="small"
                icon={<CloseOutlined />}
                aria-label="Close chat"
                onClick={() => setOpen(false)}
              />
            </div>
          </div>

          <div className="chat-panel-body" ref={listRef}>
            {error && (
              <p className="chat-empty">Unable to load messages right now.</p>
            )}
            {!error && messages.length === 0 && (
              <p className="chat-empty">
                Hi! Ask us anything about your orders or products.
              </p>
            )}
            {messages.map((msg) => {
              const fromClient = msg.senderRole === 'CLIENT';
              return (
                <div
                  key={msg.id}
                  className={`chat-row ${fromClient ? 'chat-row-client' : 'chat-row-admin'}`}
                >
                  {!fromClient && (
                    <Avatar
                      className="chat-avatar chat-avatar-admin"
                      icon={<CustomerServiceOutlined />}
                    />
                  )}
                  <div
                    className={`chat-bubble ${fromClient ? 'chat-bubble-client' : 'chat-bubble-admin'}`}
                  >
                    {!fromClient && <span className="chat-sender">Admin</span>}
                    <span className="chat-text">{msg.body}</span>
                    <span className="chat-time">{formatTime(msg.createdAt)}</span>
                  </div>
                  {fromClient && (
                    <Avatar className="chat-avatar" icon={<UserOutlined />} />
                  )}
                </div>
              );
            })}
          </div>

          <div className="chat-panel-footer">
            <Input
              className="chat-input"
              placeholder="Type your message..."
              value={text}
              maxLength={1000}
              onChange={(event) => handleTextChange(event.target.value)}
              onPressEnter={handleSend}
              disabled={isSending}
            />
            <Button
              className="chat-send"
              type="primary"
              shape="circle"
              icon={<SendOutlined />}
              aria-label="Send message"
              onClick={handleSend}
              loading={isSending}
            />
          </div>
        </div>
      )}

      {!open && (
        <button
          type="button"
          className="chat-launcher"
          aria-label="Open chat with us"
          onClick={() => setOpen(true)}
        >
          <MessageOutlined />
          {hasUnreadFromAdmin && <span className="chat-launcher-dot" />}
        </button>
      )}
    </div>
  );
}

export default ChatWidget;
