import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { SendChatMessageDto } from './dto/send-chat-message.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@Controller('chat')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CLIENT)
export class ChatController {
  constructor(private chatService: ChatService) {}

  // Client: own conversation with the shop admin
  @Get('messages')
  @Roles(UserRole.CLIENT)
  getMyMessages(@Req() req: any) {
    return this.chatService.getClientMessages(req.user.userId);
  }

  @Post('messages')
  @Roles(UserRole.CLIENT)
  sendMyMessage(@Req() req: any, @Body() dto: SendChatMessageDto) {
    return this.chatService.sendClientMessage(req.user.userId, dto.body.trim());
  }

  // Admin: all customer conversations
  @Get('admin/conversations')
  @Roles(UserRole.ADMIN)
  getConversations() {
    return this.chatService.getConversations();
  }

  @Get('admin/conversations/:userId')
  @Roles(UserRole.ADMIN)
  getThread(@Param('userId', ParseIntPipe) userId: number) {
    return this.chatService.getAdminThread(userId);
  }

  @Post('admin/conversations/:userId')
  @Roles(UserRole.ADMIN)
  replyToClient(
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chatService.replyToClient(userId, dto.body.trim());
  }
}
