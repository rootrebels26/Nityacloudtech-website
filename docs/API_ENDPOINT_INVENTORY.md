# API Endpoint Inventory

See [API_ENDPOINT_AUDIT.md](./API_ENDPOINT_AUDIT.md) for the full 242-route FastAPI & 67-route Next.js verification matrix, RBAC enforcement, and negative-test coverage.

Recent additions verified in `test_course_chat.py` (`16/16` passed):
- `DELETE /api/v1/chat/messages/{message_id}` — Permanently deletes message + attachments from DB.
- `DELETE /api/v1/chat/rooms/{room_id}/messages` (`require_admin`) — Permanently clears all messages in a room.
- `DELETE /api/v1/chat/rooms/{room_id}` (`require_admin`) — Permanently deletes a chat room and all messages/attachments.
- `POST /api/v1/admin/erp/instructors` (`require_admin`) — Accepts admin-entered `password` and sets `must_change_password = not bool(payload.password)`.
