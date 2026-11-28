import { gql } from '@apollo/client';

export const UPDATE_PROJECT_MEMBER_ROLE = gql`
  mutation UpdateProjectMemberRole(
    $projectId: UUID!
    $userId: UUID!
    $projectRole: String!
    $roleLabelId: UUID
  ) {
    updateProjectMemberRole(
      projectId: $projectId
      userId: $userId
      projectRole: $projectRole
      roleLabelId: $roleLabelId
    )
  }
`;

export const CREATE_PROJECT_ROLE = gql`
  mutation CreateProjectRole($projectId: UUID!, $name: String!) {
    createProjectRole(projectId: $projectId, name: $name) {
      id
      name
    }
  }
`;

export const UPDATE_PROJECT_ROLE = gql`
  mutation UpdateProjectRole($projectId: UUID!, $roleId: UUID!, $newName: String!) {
    updateProjectrole(projectId: $projectId, roleId: $roleId, newName: $newName) {
      id
      name
    }
  }
`;

export const DELETE_PROJECT_ROLE = gql`
  mutation DeleteProjectRole($projectId: UUID!, $roleId: UUID!) {
    deleteProjectRole(projectId: $projectId, roleId: $roleId)
  }
`;
