import { useFetchData } from "6pp";
import {
  Avatar,
  Button,
  Chip,
  MenuItem,
  Select,
  Skeleton,
  Stack,
} from "@mui/material";
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import AdminLayout from "../../components/layout/AdminLayout";
import AvatarCard from "../../components/shared/AvatarCard";
import Table from "../../components/shared/Table";
import { server } from "../../constants/config";
import { useErrors } from "../../hooks/hook";
import { transformImage } from "../../lib/features";

const ChatManagement = () => {
  const { loading, data, error } = useFetchData(
    `${server}/api/v1/admin/chats`,
    "dashboard-chats"
  );
  const usersFetch = useFetchData(
    `${server}/api/v1/admin/users`,
    "dashboard-users-for-chat-management"
  );

  useErrors([
    {
      isError: error,
      error: error,
    },
    {
      isError: usersFetch.error,
      error: usersFetch.error,
    },
  ]);

  const [rows, setRows] = useState([]);
  const users = usersFetch.data?.users || [];

  useEffect(() => {
    if (data) {
      setRows(
        data.chats.map((i) => ({
          ...i,
          id: i._id,
          avatar: i.avatar.map((i) => transformImage(i, 50)),
          memberAvatars: i.members.map((i) => transformImage(i.avatar, 50)),
          membersData: i.members,
          groupAdminsData: i.groupAdmins || [],
          creator: {
            _id: i.creator._id,
            name: i.creator.name,
            avatar: transformImage(i.creator.avatar, 50),
          },
        }))
      );
    }
  }, [data]);

  const updateLocalMembers = (chatId, userId, action) => {
    const targetUser = users.find((user) => user._id === userId);
    if (!targetUser) return;

    setRows((prev) =>
      prev.map((row) => {
        if (row._id !== chatId) return row;

        const membersData =
          action === "add"
            ? [
                ...row.membersData,
                {
                  _id: targetUser._id,
                  name: targetUser.name,
                  avatar: targetUser.avatar,
                },
              ]
            : row.membersData.filter((member) => member._id !== userId);

        return {
          ...row,
          membersData,
          groupAdminsData:
            action === "remove"
              ? row.groupAdminsData.filter((admin) => admin._id !== userId)
              : row.groupAdminsData,
          memberAvatars: membersData.map((member) =>
            transformImage(member.avatar, 50)
          ),
          totalMembers: membersData.length,
        };
      })
    );
  };

  const updateLocalGroupAdmins = (chatId, userId, action) => {
    const targetUser = users.find((user) => user._id === userId);
    if (!targetUser) return;

    setRows((prev) =>
      prev.map((row) => {
        if (row._id !== chatId) return row;

        const groupAdminsData =
          action === "grant"
            ? [
                ...row.groupAdminsData,
                {
                  _id: targetUser._id,
                  name: targetUser.name,
                  avatar: targetUser.avatar,
                },
              ]
            : row.groupAdminsData.filter((admin) => admin._id !== userId);

        return {
          ...row,
          groupAdminsData,
        };
      })
    );
  };

  const columns = useMemo(
    () => [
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
        renderCell: (params) => <AvatarCard avatar={params.row.avatar} />,
      },

      {
        field: "name",
        headerName: "Name",
        headerClassName: "table-header",
        width: 300,
      },

      {
        field: "groupChat",
        headerName: "Group",
        headerClassName: "table-header",
        width: 100,
      },
      {
        field: "totalMembers",
        headerName: "Total Members",
        headerClassName: "table-header",
        width: 120,
      },
      {
        field: "members",
        headerName: "Members",
        headerClassName: "table-header",
        width: 400,
        renderCell: (params) => (
          <AvatarCard max={100} avatar={params.row.memberAvatars} />
        ),
      },
      {
        field: "totalMessages",
        headerName: "Total Messages",
        headerClassName: "table-header",
        width: 120,
      },
      {
        field: "creator",
        headerName: "Created By",
        headerClassName: "table-header",
        width: 250,
        renderCell: (params) => (
          <Stack direction="row" alignItems="center" spacing={"1rem"}>
            <Avatar
              alt={params.row.creator.name}
              src={params.row.creator.avatar}
            />
            <span>{params.row.creator.name}</span>
          </Stack>
        ),
      },
      {
        field: "adminControls",
        headerName: "Member Controls",
        headerClassName: "table-header",
        width: 460,
        sortable: false,
        renderCell: (params) =>
          params.row.groupChat ? (
            <GroupMemberControls
              row={params.row}
              users={users}
              onUpdated={updateLocalMembers}
            />
          ) : null,
      },
      {
        field: "groupAdmins",
        headerName: "Group Admins",
        headerClassName: "table-header",
        width: 520,
        sortable: false,
        renderCell: (params) =>
          params.row.groupChat ? (
            <GroupAdminControls
              row={params.row}
              onUpdated={updateLocalGroupAdmins}
            />
          ) : null,
      },
    ],
    [users]
  );

  return (
    <AdminLayout>
      {loading || usersFetch.loading ? (
        <Skeleton height={"100vh"} />
      ) : (
        <Table
          heading={"All Chats"}
          columns={columns}
          rows={rows}
          rowHeight={150}
        />
      )}
    </AdminLayout>
  );
};

const GroupMemberControls = ({ row, users, onUpdated }) => {
  const [addUserId, setAddUserId] = useState("");
  const [removeUserId, setRemoveUserId] = useState("");
  const [loading, setLoading] = useState(false);

  const memberIds = row.membersData.map((member) => member._id);
  const addableUsers = users.filter((user) => !memberIds.includes(user._id));
  const canRemove = row.membersData.length > 3;

  const updateMembers = async (action, userId) => {
    if (!userId) return toast.error("Please select a user");

    setLoading(true);
    try {
      const { data } = await axios.put(
        `${server}/api/v1/admin/chats/${row._id}/members`,
        { action, userId },
        { withCredentials: true }
      );

      toast.success(data.message);
      onUpdated(row._id, userId, action);
      if (action === "add") setAddUserId("");
      else setRemoveUserId("");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Stack spacing="0.5rem" width="100%">
      <Stack direction="row" spacing="0.5rem">
        <Select
          size="small"
          displayEmpty
          value={addUserId}
          onChange={(e) => setAddUserId(e.target.value)}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="">Add member</MenuItem>
          {addableUsers.map((user) => (
            <MenuItem key={user._id} value={user._id}>
              {user.name}
            </MenuItem>
          ))}
        </Select>
        <Button
          size="small"
          variant="contained"
          disabled={loading}
          onClick={() => updateMembers("add", addUserId)}
        >
          Add
        </Button>
      </Stack>

      <Stack direction="row" spacing="0.5rem">
        <Select
          size="small"
          displayEmpty
          value={removeUserId}
          onChange={(e) => setRemoveUserId(e.target.value)}
          disabled={!canRemove}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="">
            {canRemove ? "Remove member" : "Minimum 3 members"}
          </MenuItem>
          {row.membersData.map((user) => (
            <MenuItem key={user._id} value={user._id}>
              {user.name}
            </MenuItem>
          ))}
        </Select>
        <Button
          size="small"
          color="error"
          variant="outlined"
          disabled={loading || !canRemove}
          onClick={() => updateMembers("remove", removeUserId)}
        >
          Remove
        </Button>
      </Stack>
    </Stack>
  );
};

const GroupAdminControls = ({ row, onUpdated }) => {
  const [grantUserId, setGrantUserId] = useState("");
  const [revokeUserId, setRevokeUserId] = useState("");
  const [loading, setLoading] = useState(false);

  const creatorId = row.creator?._id;
  const groupAdminIds = row.groupAdminsData.map((admin) => admin._id);
  const grantableMembers = row.membersData.filter(
    (member) =>
      member._id !== creatorId && !groupAdminIds.includes(member._id)
  );

  const updateGroupAdmins = async (action, userId) => {
    if (!userId) return toast.error("Please select a user");

    setLoading(true);
    try {
      const { data } = await axios.put(
        `${server}/api/v1/admin/chats/${row._id}/group-admins`,
        { action, userId },
        { withCredentials: true }
      );

      toast.success(data.message);
      onUpdated(row._id, userId, action);
      if (action === "grant") setGrantUserId("");
      else setRevokeUserId("");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Stack spacing="0.5rem" width="100%">
      <Stack direction="row" spacing="0.35rem" flexWrap="wrap">
        <Chip size="small" color="primary" label={`${row.creator.name} (Creator)`} />
        {row.groupAdminsData.map((admin) => (
          <Chip key={admin._id} size="small" label={admin.name} />
        ))}
      </Stack>

      <Stack direction="row" spacing="0.5rem">
        <Select
          size="small"
          displayEmpty
          value={grantUserId}
          onChange={(e) => setGrantUserId(e.target.value)}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="">Grant admin</MenuItem>
          {grantableMembers.map((user) => (
            <MenuItem key={user._id} value={user._id}>
              {user.name}
            </MenuItem>
          ))}
        </Select>
        <Button
          size="small"
          variant="contained"
          disabled={loading}
          onClick={() => updateGroupAdmins("grant", grantUserId)}
        >
          Grant
        </Button>
      </Stack>

      <Stack direction="row" spacing="0.5rem">
        <Select
          size="small"
          displayEmpty
          value={revokeUserId}
          onChange={(e) => setRevokeUserId(e.target.value)}
          disabled={row.groupAdminsData.length === 0}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="">
            {row.groupAdminsData.length ? "Revoke admin" : "No group admins"}
          </MenuItem>
          {row.groupAdminsData.map((user) => (
            <MenuItem key={user._id} value={user._id}>
              {user.name}
            </MenuItem>
          ))}
        </Select>
        <Button
          size="small"
          color="error"
          variant="outlined"
          disabled={loading || row.groupAdminsData.length === 0}
          onClick={() => updateGroupAdmins("revoke", revokeUserId)}
        >
          Revoke
        </Button>
      </Stack>
    </Stack>
  );
};

export default ChatManagement;
