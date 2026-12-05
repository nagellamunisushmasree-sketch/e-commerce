import { api } from './api';

// A message can arrive both in the send response and over the socket, so add it only once.
export function appendMessage(draft, message) {
  if (!draft.some((item) => item.id === message.id)) {
    draft.push(message);
  }
}

export function markAdminMessagesRead(draft) {
  draft.forEach((msg) => {
    if (msg.senderRole === 'ADMIN') msg.readByClient = true;
  });
}

// Updates one customer's row in the admin list from a new message, without refetching.
// If that row is not cached yet, refetch the list once.
export function applyMessageToConversations(dispatch, userId, message, isOpenThread) {
  let found = false;

  dispatch(
    chatApi.util.updateQueryData('getAdminConversations', undefined, (draft) => {
      const row = draft.find((conversation) => conversation.userId === userId);
      if (!row) return;

      found = true;
      row.lastMessage = message.body;
      row.lastMessageAt = message.createdAt;
      row.lastSenderRole = message.senderRole;
      if (message.senderRole === 'CLIENT') {
        row.unreadCount = isOpenThread ? 0 : row.unreadCount + 1;
      }
      draft.sort(
        (a, b) =>
          new Date(b.lastMessageAt ?? 0).getTime() -
          new Date(a.lastMessageAt ?? 0).getTime(),
      );
    }),
  );

  if (!found) {
    dispatch(chatApi.util.invalidateTags(['Chat']));
  }
}

export const chatApi = api.injectEndpoints({
  endpoints: (builder) => ({
    // Client: own conversation with the shop admin
    getChatMessages: builder.query({
      query: () => '/chat/messages',
      providesTags: ['Chat'],
    }),

    sendChatMessage: builder.mutation({
      query: (body) => ({
        url: '/chat/messages',
        method: 'POST',
        body: { body },
      }),
      // Add the sent message to the cache directly; no refetch.
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data: message } = await queryFulfilled;
          dispatch(
            chatApi.util.updateQueryData('getChatMessages', undefined, (draft) =>
              appendMessage(draft, message),
            ),
          );
        } catch {
          // The caller shows the error message.
        }
      },
    }),

    // Admin: customer conversations
    getAdminConversations: builder.query({
      query: () => '/chat/admin/conversations',
      providesTags: ['Chat'],
    }),

    getAdminChatThread: builder.query({
      query: (userId) => `/chat/admin/conversations/${userId}`,
      providesTags: ['Chat'],
    }),

    replyToChat: builder.mutation({
      query: ({ userId, body }) => ({
        url: `/chat/admin/conversations/${userId}`,
        method: 'POST',
        body: { body },
      }),
      async onQueryStarted({ userId }, { dispatch, queryFulfilled }) {
        try {
          const { data: message } = await queryFulfilled;
          dispatch(
            chatApi.util.updateQueryData('getAdminChatThread', userId, (draft) =>
              appendMessage(draft, message),
            ),
          );
          applyMessageToConversations(dispatch, userId, message, true);
        } catch {
          // The caller shows the error message.
        }
      },
    }),
  }),
});

export const {
  useGetChatMessagesQuery,
  useSendChatMessageMutation,
  useGetAdminConversationsQuery,
  useGetAdminChatThreadQuery,
  useReplyToChatMutation,
} = chatApi;
