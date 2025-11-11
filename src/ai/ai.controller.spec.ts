import { Test, TestingModule } from '@nestjs/testing';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { ConversationContext, AgentAction } from './dto';

describe('AiController', () => {
  let controller: AiController;
  let service: AiService;

  const mockUser = {
    userId: 'user-123',
    email: 'test@example.com',
  };

  const mockAiService = {
    createConversation: jest.fn(),
    sendMessage: jest.fn(),
    getUserConversations: jest.fn(),
    getConversationHistory: jest.fn(),
    archiveConversation: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [
        {
          provide: AiService,
          useValue: mockAiService,
        },
      ],
    }).compile();

    controller = module.get<AiController>(AiController);
    service = module.get<AiService>(AiService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createConversation', () => {
    it('should create a new conversation', async () => {
      const createDto = {
        title: 'Test Conversation',
        context: ConversationContext.EMAIL,
        contextId: 'email-123',
      };

      const expectedResult = {
        id: 'conv-123',
        userId: mockUser.userId,
        ...createDto,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockAiService.createConversation.mockResolvedValue(expectedResult);

      const result = await controller.createConversation(createDto, {
        user: mockUser,
      });

      expect(result).toEqual(expectedResult);
      expect(service.createConversation).toHaveBeenCalledWith(
        mockUser.userId,
        createDto,
      );
    });
  });

  describe('sendMessage', () => {
    it('should send a message and get AI response', async () => {
      const sendDto = {
        content: 'Help me create an email',
        conversationId: 'conv-123',
        enabledActions: [AgentAction.CREATE_EMAIL],
      };

      const expectedResponse = {
        id: 'msg-123',
        content: 'I can help you create an email...',
        role: 'ASSISTANT' as any,
        conversationId: 'conv-123',
        timestamp: new Date(),
      };

      mockAiService.sendMessage.mockResolvedValue(expectedResponse);

      const result = await controller.sendMessage(sendDto, { user: mockUser });

      expect(result).toEqual(expectedResponse);
      expect(service.sendMessage).toHaveBeenCalledWith(
        mockUser.userId,
        sendDto,
      );
    });
  });

  describe('getConversations', () => {
    it('should get all user conversations', async () => {
      const expectedConversations = [
        {
          id: 'conv-1',
          title: 'Email Help',
          lastMessage: 'Can you help me?',
          messageCount: 5,
        },
        {
          id: 'conv-2',
          title: 'Workflow Question',
          lastMessage: 'How do I update a workflow?',
          messageCount: 3,
        },
      ];

      mockAiService.getUserConversations.mockResolvedValue(
        expectedConversations,
      );

      const result = await controller.getConversations({ user: mockUser });

      expect(result).toEqual(expectedConversations);
      expect(service.getUserConversations).toHaveBeenCalledWith(
        mockUser.userId,
      );
    });
  });

  describe('getConversationHistory', () => {
    it('should get conversation history with pagination', async () => {
      const conversationId = 'conv-123';
      const query = { limit: 50 };

      const expectedHistory = {
        conversationId,
        title: 'Test Conversation',
        messages: [
          {
            id: 'msg-1',
            content: 'Hello',
            role: 'USER',
            timestamp: new Date(),
          },
          {
            id: 'msg-2',
            content: 'Hi there!',
            role: 'ASSISTANT',
            timestamp: new Date(),
          },
        ],
        hasMore: false,
      };

      mockAiService.getConversationHistory.mockResolvedValue(expectedHistory);

      const result = await controller.getConversationHistory(
        conversationId,
        query,
        { user: mockUser },
      );

      expect(result).toEqual(expectedHistory);
      expect(service.getConversationHistory).toHaveBeenCalledWith(
        mockUser.userId,
        conversationId,
        query,
      );
    });
  });

  describe('archiveConversation', () => {
    it('should archive a conversation', async () => {
      const conversationId = 'conv-123';
      const expectedResult = {
        success: true,
        message: 'Conversation archived successfully',
      };

      mockAiService.archiveConversation.mockResolvedValue(expectedResult);

      const result = await controller.archiveConversation(conversationId, {
        user: mockUser,
      });

      expect(result).toEqual(expectedResult);
      expect(service.archiveConversation).toHaveBeenCalledWith(
        mockUser.userId,
        conversationId,
      );
    });
  });
});
