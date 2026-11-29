package com.example.service;

import java.util.List;

import com.example.exception.ChatException;
import com.example.exception.ProjectException;
import com.example.exception.UserException;
import com.example.model.Message;

public interface MessageService {

    Message sendMessage(Long senderId, Long chatId, String content) throws UserException, ChatException, ProjectException;

    List<Message> getMessagesByProjectId(Long projectId) throws ProjectException, ChatException;
}

