package com.orchestragent.infrastructure.context;

import com.orchestragent.application.workspace.InvitationService;
import com.orchestragent.application.workspace.MemberService;
import com.orchestragent.application.workspace.WorkspaceAccess;
import com.orchestragent.application.workspace.WorkspaceService;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.interfaces.gateway.IRateLimiter;
import com.orchestragent.domain.shared.interfaces.repository.IFileStorage;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.workspace.interfaces.gateway.IInvitationMailer;
import com.orchestragent.domain.workspace.interfaces.gateway.IProjectCounter;
import com.orchestragent.domain.workspace.interfaces.repository.IInvitationRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IWorkspaceRepository;
import com.orchestragent.domain.workspace.interfaces.service.IInvitationService;
import com.orchestragent.domain.workspace.interfaces.service.IMemberService;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceService;
import com.orchestragent.infrastructure.security.AuthProperties;
import java.time.Clock;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Creates the use cases of the workspace area and hands them out as their domain interfaces. */
@Configuration(proxyBeanMethods = false)
public class WorkspaceContext {

    @Bean
    IWorkspaceAccess workspaceAccess(IMemberRepository members) {
        return new WorkspaceAccess(members);
    }

    @Bean
    IWorkspaceService workspaceService(IWorkspaceRepository workspaces, IMemberRepository members,
                                       IInvitationRepository invitations, IProjectCounter projects,
                                       IWorkspaceAccess access, IFileStorage files, Clock clock) {
        return new WorkspaceService(workspaces, members, invitations, projects, access, files, clock, IdUtil::newV7);
    }

    @Bean
    IMemberService memberService(IWorkspaceRepository workspaces, IMemberRepository members, IWorkspaceAccess access) {
        return new MemberService(workspaces, members, access);
    }

    @Bean
    IInvitationService invitationService(IWorkspaceRepository workspaces, IMemberRepository members,
                                         IInvitationRepository invitations, IWorkspaceAccess access,
                                         IUserService users, IRateLimiter limiter, IInvitationMailer mailer,
                                         ApplicationEventPublisher events, Clock clock, AuthProperties auth) {
        return new InvitationService(workspaces, members, invitations, access, users, limiter, mailer, events, clock,
                IdUtil::newV7, auth.baseUrl());
    }
}
