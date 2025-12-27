import { DealerApplication } from '@/types';

// In-memory store (replace with actual database later)
let applications: DealerApplication[] = [];

export const dealerApplicationService = {
  // Create new application
  createApplication: (application: Omit<DealerApplication, 'id' | 'status' | 'createdAt' | 'updatedAt'>): DealerApplication => {
    const newApplication: DealerApplication = {
      ...application,
      id: `app-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    applications.push(newApplication);
    return newApplication;
  },

  // Get all applications (admin)
  getAllApplications: (): DealerApplication[] => {
    return applications.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  // Get applications by status
  getApplicationsByStatus: (status: DealerApplication['status']): DealerApplication[] => {
    return applications
      .filter(app => app.status === status)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // Get single application
  getApplicationById: (id: string): DealerApplication | undefined => {
    return applications.find(app => app.id === id);
  },

  // Approve application (would create dealer account in real implementation)
  approveApplication: (id: string, reviewedBy: string): DealerApplication | null => {
    const application = applications.find(app => app.id === id);
    if (!application) return null;

    application.status = 'approved';
    application.reviewedAt = new Date().toISOString();
    application.reviewedBy = reviewedBy;
    application.updatedAt = new Date().toISOString();

    // TODO: Create dealer account here in real implementation
    // createDealerAccount(application);

    return application;
  },

  // Reject application
  rejectApplication: (id: string, reviewedBy: string, reason?: string): DealerApplication | null => {
    const application = applications.find(app => app.id === id);
    if (!application) return null;

    application.status = 'rejected';
    application.reviewedAt = new Date().toISOString();
    application.reviewedBy = reviewedBy;
    application.rejectionReason = reason;
    application.updatedAt = new Date().toISOString();

    return application;
  },

  // Check if email already has application
  hasExistingApplication: (email: string): boolean => {
    return applications.some(app => 
      app.contactEmail.toLowerCase() === email.toLowerCase() && 
      app.status === 'pending'
    );
  },
};
