import { useFetchData } from "6pp";
import {
  Avatar,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import AdminLayout from "../../components/layout/AdminLayout";
import Table from "../../components/shared/Table";
import { server } from "../../constants/config";
import { useErrors } from "../../hooks/hook";
import { transformImage } from "../../lib/features";
import axios from "axios";
import toast from "react-hot-toast";

const makeColumns = ({ onDetails, onPassword, onStatus }) => [
  {
    field: "id",
    headerName: "ID",
    headerClassName: "table-header",
    width: 200,
  },
  {
    field: "avatar",
    headerName: "Avatar",
    headerClassName: "table-header",
    width: 150,
    renderCell: (params) => (
      <Avatar alt={params.row.name} src={params.row.avatar} />
    ),
  },

  {
    field: "name",
    headerName: "Name",
    headerClassName: "table-header",
    width: 200,
  },
  {
    field: "username",
    headerName: "Username",
    headerClassName: "table-header",
    width: 200,
  },
  {
    field: "friends",
    headerName: "Friends",
    headerClassName: "table-header",
    width: 150,
  },
  {
    field: "employeeId",
    headerName: "Employee ID",
    headerClassName: "table-header",
    width: 160,
  },
  {
    field: "groups",
    headerName: "Groups",
    headerClassName: "table-header",
    width: 200,
  },
  {
    field: "active",
    headerName: "Active",
    headerClassName: "table-header",
    width: 120,
  },
  {
    field: "permissions",
    headerName: "Permissions",
    headerClassName: "table-header",
    width: 260,
    renderCell: (params) => <PermissionToggle user={params.row} />,
  },
  {
    field: "actions",
    headerName: "Actions",
    headerClassName: "table-header",
    width: 360,
    renderCell: (params) => (
      <Stack direction="row" spacing="0.5rem">
        <Button size="small" onClick={() => onDetails(params.row)}>
          Details
        </Button>
        <Button size="small" onClick={() => onPassword(params.row)}>
          Password
        </Button>
        <Button
          size="small"
          color={params.row.active ? "error" : "success"}
          onClick={() => onStatus(params.row)}
        >
          {params.row.active ? "Deactivate" : "Activate"}
        </Button>
      </Stack>
    ),
  },
];

const PermissionToggle = ({ user }) => {
  const [checked, setChecked] = useState(
    user?.permissions?.createGroup === true
  );
  const [loading, setLoading] = useState(false);

  const changeHandler = async (event) => {
    const nextValue = event.target.checked;
    setChecked(nextValue);
    setLoading(true);
    try {
      const { data } = await axios.put(
        `${server}/api/v1/admin/users/${user._id}/permissions`,
        { permissions: { createGroup: nextValue } },
        { withCredentials: true }
      );
      toast.success(data.message);
    } catch (error) {
      setChecked(!nextValue);
      toast.error(error?.response?.data?.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Stack direction="row" alignItems="center" spacing="0.5rem">
      <Switch checked={checked} onChange={changeHandler} disabled={loading} />
      <Typography variant="body2">Create Group</Typography>
    </Stack>
  );
};
const UserManagement = () => {
  const { loading, data, error } = useFetchData(
    `${server}/api/v1/admin/users`,
    "dashboard-users"
  );

  useErrors([
    {
      isError: error,
      error: error,
    },
  ]);

  const [rows, setRows] = useState([]);
  const [details, setDetails] = useState(null);
  const [passwordUser, setPasswordUser] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    username: "",
    employeeId: "",
    password: "",
    bio: "Available",
  });

  useEffect(() => {
    if (data) {
      setRows(
        data.users.map((i) => ({
          ...i,
          id: i._id,
          avatar: transformImage(i.avatar, 50),
        }))
      );
    }
  }, [data]);

  const updateRow = (userId, patch) => {
    setRows((prev) =>
      prev.map((row) => (row._id === userId ? { ...row, ...patch } : row))
    );
  };

  const openDetails = async (user) => {
    try {
      const { data } = await axios.get(
        `${server}/api/v1/admin/users/${user._id}`,
        { withCredentials: true }
      );
      setDetails(data.user);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to fetch user");
    }
  };

  const toggleStatus = async (user) => {
    const active = !user.active;
    try {
      const { data } = await axios.put(
        `${server}/api/v1/admin/users/${user._id}/status`,
        { active },
        { withCredentials: true }
      );
      updateRow(user._id, { active });
      toast.success(data.message);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Status update failed");
    }
  };

  const updatePassword = async () => {
    try {
      const { data } = await axios.put(
        `${server}/api/v1/admin/users/${passwordUser._id}/password`,
        { password: newPassword },
        { withCredentials: true }
      );
      toast.success(data.message);
      setPasswordUser(null);
      setNewPassword("");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Password update failed");
    }
  };

  const createUser = async () => {
    try {
      const { data } = await axios.post(
        `${server}/api/v1/admin/users`,
        createForm,
        { withCredentials: true }
      );
      setRows((prev) => [
        ...prev,
        {
          ...data.user,
          id: data.user._id,
          avatar: transformImage(data.user.avatar.url, 50),
          friends: 0,
          groups: 0,
        },
      ]);
      toast.success(data.message);
      setCreateOpen(false);
      setCreateForm({
        name: "",
        username: "",
        employeeId: "",
        password: "",
        bio: "Available",
      });
    } catch (error) {
      toast.error(error?.response?.data?.message || "User creation failed");
    }
  };

  const columns = makeColumns({
    onDetails: openDetails,
    onPassword: setPasswordUser,
    onStatus: toggleStatus,
  });

  return (
    <AdminLayout>
      {loading ? (
        <Skeleton height={"100vh"} />
      ) : (
        <>
          <Table
            heading={"All Users"}
            columns={columns}
            rows={rows}
            actions={
              <Stack direction="row" justifyContent="flex-end" mb="1rem">
                <Button variant="contained" onClick={() => setCreateOpen(true)}>
                  Create User
                </Button>
              </Stack>
            }
          />

          <Dialog open={Boolean(details)} onClose={() => setDetails(null)} fullWidth>
            <DialogTitle>User Details</DialogTitle>
            <DialogContent>
              {details && (
                <Stack spacing="0.75rem" mt="0.5rem">
                  <Typography>Name: {details.name}</Typography>
                  <Typography>Username: {details.username}</Typography>
                  <Typography>Employee ID: {details.employeeId}</Typography>
                  <Typography>Bio: {details.bio}</Typography>
                  <Typography>Status: {details.active ? "Active" : "Inactive"}</Typography>
                  <Typography>Role: {details.role}</Typography>
                  <Typography>
                    Password: {details.passwordReadable ? details.password : "Not readable for older accounts"}
                  </Typography>
                </Stack>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setDetails(null)}>Close</Button>
            </DialogActions>
          </Dialog>

          <Dialog open={Boolean(passwordUser)} onClose={() => setPasswordUser(null)} fullWidth>
            <DialogTitle>Update Password</DialogTitle>
            <DialogContent>
              <TextField
                fullWidth
                margin="normal"
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setPasswordUser(null)}>Cancel</Button>
              <Button variant="contained" onClick={updatePassword} disabled={!newPassword}>
                Update
              </Button>
            </DialogActions>
          </Dialog>

          <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth>
            <DialogTitle>Create User</DialogTitle>
            <DialogContent>
              {["name", "username", "employeeId", "password", "bio"].map((field) => (
                <TextField
                  key={field}
                  fullWidth
                  required={field !== "bio"}
                  margin="normal"
                  label={field === "employeeId" ? "Employee ID" : field}
                  type={field === "password" ? "password" : "text"}
                  value={createForm[field]}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, [field]: e.target.value }))
                  }
                />
              ))}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="contained" onClick={createUser}>
                Create
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </AdminLayout>
  );
};

export default UserManagement;
