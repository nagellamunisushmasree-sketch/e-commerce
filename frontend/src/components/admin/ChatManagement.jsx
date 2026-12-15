import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { emitRealtime, useRealtimeEvent } from '../../hooks/useRealtimeEvent';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfigProvider,
  Empty,
  Input,
  message,
  Typography,
  theme as antdTheme,
} from 'antd';
import { useTheme } from '../../context/ThemeContext';
import {
  CustomerServiceOutlined,
  MessageOutlined,
  PaperClipOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  appendMessage,
  applyMessageToConversations,
  chatApi,
  useGetAdminChatThreadQuery,
  useGetAdminConversationsQuery,
  useReplyToChatMutation,
} from '../../services/chatApi';


function formatListTime(value) {
  if (!value) return '';
  const date = new Date(value);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return sameDay
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ChatManagement() {
  const [selectedId, setSelectedId] = useState(null);
  const { theme } = useTheme();
  const [text, setText] = useState('');
  const [typingUserIds, setTypingUserIds] = useState([]);
  const messagesRef = useRef(null);
  const dispatch = useDispatch();

  const { data: conversations = [], isLoading: loadingList } =
    useGetAdminConversationsQuery();

  // Nothing opens until an admin clicks a conversation.
  const activeId = selectedId;
  const activeConversation = conversations.find((c) => c.userId === activeId);

  const { data: thread = [], isFetching: loadingThread } = useGetAdminChatThreadQuery(
    activeId,
    { skip: !activeId },
  );
  const [replyToChat, { isLoading: isSending }] = useReplyToChatMutation();

  // A customer message arrives over the socket and goes straight into the cache.
  // The open thread is marked read on the server, without refetching.
  const handleChatMessage = useCallback(
    ({ userId, message: incoming }) => {
      const isOpenThread = userId === activeId;

      dispatch(
        chatApi.util.updateQueryData('getAdminChatThread', userId, (draft) =>
          appendMessage(draft, incoming),
        ),
      );
      applyMessageToConversations(dispatch, userId, incoming, isOpenThread);

      if (isOpenThread && incoming.senderRole === 'CLIENT') {
        emitRealtime('chat:read', { userId });
      }
    },
    [dispatch, activeId],
  );
  useRealtimeEvent('chat:message', handleChatMessage);
  // When a customer starts typing, store their user ID.
  const handleTyping = useCallback(({ userId }) => {
    console.log('Admin received typing:', userId);
    setTypingUserIds((prev) =>
      prev.includes(userId) ? prev : [...prev, userId],
    );
  }, []);

  useRealtimeEvent('chat:typing', handleTyping);

// When a customer stops typing, remove their user ID.
  const handleStopTyping = useCallback(({ userId }) => {
    setTypingUserIds((prev) =>
      prev.filter((id) => id !== userId),
    );
  }, []);

useRealtimeEvent('chat:stop-typing', handleStopTyping);

  // Show the newest message when a thread opens or a new one arrives.
  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [thread, activeId, typingUserIds]);

  const handleSend = async () => {
    const body = text.trim();
    if (!body || !activeId) return;

    try {
      await replyToChat({ userId: activeId, body }).unwrap();
      setText('');
    } catch (requestError) {
      message.error(requestError?.data?.message || 'Reply could not be sent');
    }
  };

  // Always light: this panel stays white even when the Dark theme is on.
  return (
    <ConfigProvider theme={{ algorithm: theme === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm, token: {colorPrimary: "#db2777", borderRadius: 10,}, }}>
    <Card
      className="admin-chat-card"
      styles={{ body: { padding: 0 } }}
      title={
        <span className="admin-chat-title">
          <MessageOutlined /> Chat Management
        </span>
      }
    >
      <div className="admin-chat">
        <div className="admin-chat-list">
          {!loadingList && conversations.length === 0 && (
            <Empty
              className="admin-chat-empty"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No customer messages yet"
            />
          )}

          {conversations.map((conversation) => {
            const isActive = conversation.userId === activeId;
            return (
              <button
                key={conversation.userId}
                type="button"
                className={`admin-chat-item ${isActive ? 'active' : ''}`}
                onClick={() => setSelectedId(conversation.userId)}
              >
                <Avatar className="admin-chat-avatar" icon={<UserOutlined />} />
                <span className="admin-chat-item-main">
                  <span className="admin-chat-item-name">{conversation.username}</span>
                  <span className="admin-chat-item-preview">
                    {typingUserIds.some(
                      (id) => String(id) === String(conversation.userId)
                    ) ? (
                      'typing...'
                    ) : (
                    <>
                      {conversation.lastSenderRole === 'ADMIN' && 'You: '}
                      {conversation.lastMessage}
                    </>
                    )}
                  </span>
                </span>
                <span className="admin-chat-item-meta">
                  <span>{formatListTime(conversation.lastMessageAt)}</span>
                  {conversation.unreadCount > 0 && (
                    <Badge count={conversation.unreadCount} />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div className="admin-chat-thread">
          {activeConversation ? (
            <>
              <div className="admin-chat-thread-header">
                <Avatar className="admin-chat-avatar" icon={<UserOutlined />} />
                <div>
                  <Typography.Text strong>{activeConversation.username}</Typography.Text>
                  <br />
                  <Typography.Text type="secondary">Customer</Typography.Text>
                </div>
              </div>

              <div className="admin-chat-messages" ref={messagesRef}>
                {loadingThread && thread.length === 0 && (
                  <Typography.Text type="secondary">Loading messages…</Typography.Text>
                )}
                {thread.map((msg) => {
                  const fromAdmin = msg.senderRole === 'ADMIN';
                  return (
                    <div
                      key={msg.id}
                      className={`chat-row ${fromAdmin ? 'chat-row-admin' : 'chat-row-client'}`}
                    >
                      {fromAdmin && (
                        <Avatar
                          className="chat-avatar chat-avatar-admin"
                          icon={<CustomerServiceOutlined />}
                        />
                      )}
                      <div
                        className={`chat-bubble ${fromAdmin ? 'chat-bubble-admin' : 'chat-bubble-client'}`}
                      >
                        {fromAdmin && <span className="chat-sender">Admin</span>}
                        <span className="chat-text">{msg.body}</span>
                        <span className="chat-time">{formatTime(msg.createdAt)}</span>
                      </div>
                      {!fromAdmin && (
                        <Avatar className="chat-avatar" icon={<UserOutlined />} />
                      )}
                    </div>
                  );
                })}
                {typingUserIds.some(
                  (id) => String(id) === String(activeId)
                  ) && (  
                  <Typography.Text type="secondary">
                    typing...
                  </Typography.Text>
                )}
              </div>

              <div className="admin-chat-footer">
                <Button
                  type="text"
                  className="admin-chat-attach"
                  icon={<PaperClipOutlined />}
                  aria-label="Attach file (not available yet)"
                  disabled
                />
                <Input
                  className="admin-chat-input"
                  placeholder="Type your message..."
                  value={text}
                  maxLength={1000}
                  onChange={(event) => setText(event.target.value)}
                  onPressEnter={handleSend}
                  disabled={isSending}
                />
                <Button
                  type="primary"
                  shape="circle"
                  className="admin-chat-send"
                  icon={<SendOutlined />}
                  aria-label="Send reply"
                  onClick={handleSend}
                  loading={isSending}
                />
              </div>
            </>
          ) : (
            <div className="admin-chat-thread-empty" />
          )}
        </div>
      </div>
    </Card>
    </ConfigProvider>
  );
}

export default ChatManagement;
