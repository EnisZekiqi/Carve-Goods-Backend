/// <reference types="jest" />
import { BlogController } from '../controller/blog.controller'; // Fix this path if needed too!
import { BlogService } from '../service/blog.service';
import { Request, Response } from 'express';
// 1. Tell Jest to automatically mock the entire BlogService
jest.mock('../service/blog.service');

describe('BlogController.getBlogID', () => {
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let jsonMock: jest.Mock;
    let statusMock: jest.Mock;

    // This runs before every single test case to reset our fake req and res
    beforeEach(() => {
        jsonMock = jest.fn();
        statusMock = jest.fn().mockReturnValue({ json: jsonMock });

        mockRequest = {
            params: {}
        };
        
        mockResponse = {
            status: statusMock
        };
    });

    // Test 1: The Happy Path
    test('should return 200 and blog data when a valid ID is provided', async () => {
        // Arrange
        mockRequest.params = { id: 'blog-123' };
        const fakeBlogData = { id: 'blog-123', title: 'Learning Jest', content: '...' };
        
        // Force our mocked service to return our fake data
        (BlogService.getBlogDetails as jest.Mock).mockResolvedValue(fakeBlogData);

        // Act
        await BlogController.getBlogID(mockRequest as Request, mockResponse as Response);

        // Assert
        expect(statusMock).toHaveBeenCalledWith(200);
        expect(jsonMock).toHaveBeenCalledWith(fakeBlogData);
    });

    // Test 2: The Sad Path (Missing/Invalid ID)
    test('should return 400 if ID is missing', async () => {
        // Arrange
        mockRequest.params = {id:'blog-123'}; // No ID provided

        // Act
        await BlogController.getBlogID(mockRequest as Request, mockResponse as Response);

        // Assert
        expect(statusMock).toHaveBeenCalledWith(400);
        expect(jsonMock).toHaveBeenCalledWith({ error: "Missing ID" });
    });

    // Test 3: The Sad Path (Service Throws Error / Database down)
    test('should return 500 if BlogService throws an exception', async () => {
        // Arrange
        mockRequest.params = { id: 'blog-123' };
        (BlogService.getBlogDetails as jest.Mock).mockRejectedValue(new Error('DB Error'));

        // Act
        await BlogController.getBlogID(mockRequest as Request, mockResponse as Response);

        // Assert
        expect(statusMock).toHaveBeenCalledWith(500);
        expect(jsonMock).toHaveBeenCalledWith({ error: 'Internal server error ' });
    });
});