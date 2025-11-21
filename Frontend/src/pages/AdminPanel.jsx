import React, { useState, useEffect, useCallback } from "react";
import { Layout } from "@/components/shared";
import { Header } from "@/components/Home";
import { UsersTable, CreateUserDialog, EditUserDialog } from "@/components/AdminPanel";
import { Button } from "@/components/ui/button";
import { Plus, Users } from "lucide-react";
import { toast } from "sonner";

const AdminPanel = ({ isAdmin = false }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [paginationLoading, setPaginationLoading] = useState(false);

  const fetchUsers = useCallback(async (search = searchTerm, page = currentPage) => {
    try {
      if (page === 1) setLoading(true);
      setPaginationLoading(true);
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/users/get-users?page=${page}&limit=10&search=${search}`,
        {
          method: "GET",
          credentials: 'include',
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
      
      if (!response.ok) {
        throw new Error("Failed to fetch users");
      }
      
      const data = await response.json();
      setUsers(data.users || []);
      
      if (data.pagination) {
        setTotalPages(data.pagination.totalPages);
        setCurrentPage(data.pagination.page);
      }
    } catch (error) {
      toast.error("Error fetching users", {
        description: error.message,
      });
    } finally {
      setLoading(false);
      setPaginationLoading(false);
    }
  }, [searchTerm, currentPage]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearch = async () => {
    await fetchUsers(searchTerm, 1);
  };

  const handleCreateUser = () => {
    setIsCreateOpen(true);
  };

  const handleEditUser = (user) => {
    setSelectedUser(user);
    setIsEditOpen(true);
  };

  const handleCreateSuccess = () => {
    setIsCreateOpen(false);
    fetchUsers();
    toast.success("User created successfully");
  };

  const handleEditSuccess = () => {
    setIsEditOpen(false);
    setSelectedUser(null);
    fetchUsers();
    toast.success("User updated successfully");
  };

  const handleDeleteUser = async (userId) => {
    if (!confirm("Are you sure you want to delete this user? This action cannot be undone.")) {
      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/users/delete-user/${userId}`,
        {
          method: "DELETE",
          credentials: 'include',
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete user");
      }

      toast.success("User deleted successfully");
      fetchUsers();
    } catch (error) {
      toast.error("Error deleting user", {
        description: error.message,
      });
    }
  };

  return (
    <Layout>
      <Header isAdmin={isAdmin} />
      <div className="container mx-auto px-4 py-8">
        <div className="bg-gradient-to-br from-card/90 to-card/50 backdrop-blur-sm border-2 border-primary/10 rounded-2xl p-8 shadow-2xl shadow-primary/10">
          {/* Header */}
          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
              <Users className="w-8 h-8 text-primary" />
              <h1 className="text-3xl font-bold bg-gradient-to-r from-primary/90 to-primary/70 bg-clip-text text-transparent">
                User Management
              </h1>
            </div>
            <Button
              onClick={handleCreateUser}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create User
            </Button>
          </div>

          {/* Users Table */}
          <UsersTable
            users={users}
            loading={loading}
            currentPage={currentPage}
            totalPages={totalPages}
            searchTerm={searchTerm}
            onSearchChange={(e) => setSearchTerm(e.target.value)}
            onSearch={handleSearch}
            onEdit={handleEditUser}
            onDelete={handleDeleteUser}
            onPageChange={(page) => fetchUsers(searchTerm, page)}
            paginationLoading={paginationLoading}
          />
        </div>
      </div>

      {/* Create User Dialog */}
      {isCreateOpen && (
        <CreateUserDialog
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onSuccess={handleCreateSuccess}
        />
      )}

      {/* Edit User Dialog */}
      {isEditOpen && selectedUser && (
        <EditUserDialog
          user={selectedUser}
          isOpen={isEditOpen}
          onClose={() => {
            setIsEditOpen(false);
            setSelectedUser(null);
          }}
          onSuccess={handleEditSuccess}
        />
      )}
    </Layout>
  );
};

export default AdminPanel;
