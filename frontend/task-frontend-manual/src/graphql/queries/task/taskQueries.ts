import { gql } from "@apollo/client";

export const GET_PROJECT_TASKS = gql`
    query GetProjectTasks($projectId: UUID!) {
        projectTasks(projectId: $projectId) {
            id
            projectId
            authorId
            assigneeIds
            statusId
            title
            notes
            priority
            startDate
            dueDate
            createdAt
            updatedAt
        }
    }
`;

export const GET_TASK_WORKLOGS = gql`
    query GetTaskWorklogs($taskId: UUID!) {
        taskWorklogs(taskId: $taskId) {
            id taskId userId userName roleName hoursSpent logDate comment
        }
    }
`;

export const LOG_WORK = gql`
    mutation LogWork($input: WorkLogInput!) {
        logWork(input: $input)
    }
`;

export const UPDATE_WORKLOG = gql`
    mutation UpdateWorkLog($input: UpdateWorkLogInput!) {
        updateWorkLog(input: $input)
    }
`;

export const DELETE_WORKLOG = gql`
    mutation DeleteWorkLog($workLogId: UUID!) {
        deleteWorkLog(workLogId: $workLogId)
    }
`;

export const GET_TASK_ASSIGNMENTS = gql`
    query GetTaskAssignments($taskId: UUID!) {
        taskAssignments(taskId: $taskId) {
            id
            userId
            userName
            roleId
            roleName
            estimatedHours
        }
    }
`;

