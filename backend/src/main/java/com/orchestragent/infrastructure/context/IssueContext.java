package com.orchestragent.infrastructure.context;

import com.orchestragent.application.issue.IssueService;
import com.orchestragent.application.issue.ProjectService;
import com.orchestragent.application.issue.StatusService;
import com.orchestragent.domain.issue.interfaces.repository.IIssueRepository;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.interfaces.service.IIssueService;
import com.orchestragent.domain.issue.interfaces.service.IProjectService;
import com.orchestragent.domain.issue.interfaces.service.IStatusService;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.workspace.interfaces.service.IMemberService;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Creates the use cases of the issue area and hands them out as their domain interfaces. */
@Configuration(proxyBeanMethods = false)
public class IssueContext {

    @Bean
    IProjectService projectService(IProjectRepository projects, IIssueRepository issues, IWorkspaceAccess access,
                                   Clock clock) {
        return new ProjectService(projects, issues, access, clock, IdUtil::newV7);
    }

    @Bean
    IStatusService statusService(IStatusRepository statuses, IIssueRepository issues, IWorkspaceAccess access) {
        return new StatusService(statuses, issues, access, IdUtil::newV7);
    }

    @Bean
    IIssueService issueService(IIssueRepository issues, IProjectRepository projects, IStatusRepository statuses,
                               IWorkspaceAccess access, IMemberService members, Clock clock) {
        return new IssueService(issues, projects, statuses, access, members, clock, IdUtil::newV7);
    }
}
