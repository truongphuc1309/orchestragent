package com.orchestragent.infrastructure.context;

import com.orchestragent.application.issue.ProjectService;
import com.orchestragent.application.issue.StatusService;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.interfaces.service.IProjectService;
import com.orchestragent.domain.issue.interfaces.service.IStatusService;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Creates the use cases of the issue area and hands them out as their domain interfaces. */
@Configuration(proxyBeanMethods = false)
public class IssueContext {

    @Bean
    IProjectService projectService(IProjectRepository projects, IWorkspaceAccess access, Clock clock) {
        return new ProjectService(projects, access, clock, IdUtil::newV7);
    }

    @Bean
    IStatusService statusService(IStatusRepository statuses, IWorkspaceAccess access) {
        return new StatusService(statuses, access, IdUtil::newV7);
    }
}
