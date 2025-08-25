import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Edit, Trash2, Search, RefreshCw } from "lucide-react";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

const UsersTable = ({
  users,
  loading,
  currentPage,
  totalPages,
  searchTerm,
  onSearchChange,
  onSearch,
  onEdit,
  onDelete,
  onPageChange,
  paginationLoading,
}) => {
  const getRoleColor = (role) => {
    switch (role) {
      case "ADMIN":
        return "text-red-600 bg-red-100 border-red-200";
      case "CREATOR":
        return "text-blue-600 bg-blue-100 border-blue-200";
      default:
        return "text-gray-600 bg-gray-100 border-gray-200";
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Input
            type="email"
            placeholder="Search users by email..."
            value={searchTerm}
            onChange={onSearchChange}
            onKeyPress={(e) => e.key === "Enter" && onSearch()}
            className="pl-10 pr-4"
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        </div>
        <Button
          onClick={onSearch}
          disabled={!searchTerm.trim()}
          variant="outline"
          size="sm"
        >
          Search
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto bg-background/30 rounded-xl border border-muted/20">
        <table className="w-full">
          <thead>
            <tr className="border-b-2 border-primary/20">
              <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                Username
              </th>
              <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                Email
              </th>
              <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                Role
              </th>
              <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                Created At
              </th>
              <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className="py-12 px-6 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span className="text-muted-foreground/70 text-lg">
                      Loading users...
                    </span>
                  </div>
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan="5" className="py-12 px-6 text-center">
                  <div className="text-muted-foreground/70 text-lg">
                    {searchTerm
                      ? "🔍 No users found matching this email"
                      : "👥 No users found"}
                  </div>
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr
                  key={user.id}
                  className="border-b border-muted/20 hover:bg-gradient-to-r hover:from-primary/5 hover:to-primary/2 transition-colors"
                >
                  <td className="py-4 px-6 font-semibold text-foreground/90">
                    {user.username}
                  </td>
                  <td className="py-4 px-6 text-foreground/80">
                    {user.email}
                  </td>
                  <td className="py-4 px-6">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getRoleColor(user.role)}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-foreground/80 text-sm">
                    {formatDate(user.createdAt)}
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onEdit(user)}
                              className="h-8 w-8 p-0 hover:bg-primary/10"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Edit user</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>

                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onDelete(user.id)}
                              className="h-8 w-8 p-0 hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Delete user</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center">
          <div className="flex items-center space-x-2 bg-background/50 backdrop-blur-sm rounded-full px-2 py-1 border border-primary/20 shadow-sm">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1 || paginationLoading}
              className="h-8 w-8 p-0 rounded-full hover:bg-primary/10 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {paginationLoading ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <span>‹</span>
              )}
            </Button>

            <div className="flex items-center px-2 py-1 bg-primary/10 rounded-full min-w-[60px] justify-center">
              <span className="text-xs font-medium text-primary">
                {currentPage}
              </span>
              <span className="mx-1 text-xs text-muted-foreground/60">/</span>
              <span className="text-xs font-medium text-primary">
                {totalPages}
              </span>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage === totalPages || paginationLoading}
              className="h-8 w-8 p-0 rounded-full hover:bg-primary/10 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {paginationLoading ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <span>›</span>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersTable;
