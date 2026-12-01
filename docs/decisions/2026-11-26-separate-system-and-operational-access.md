# Separate system and operational access

PSI keeps the existing `admin` role identifier and displays it as Operations Admin. The `manage-system-access` gate gives Super Admin control of account changes and the system audit log. The `administer` gate grants operational administration to Operations Admin. Reporting, Terminals, Issues, and Evaluations share the `access-operations` gate, with their existing policies for specific actions. Super Admin lands on a system administration workspace. Accounting Admin is assignable and lands on an Accounting workspace while the module is pending.

The first Super Admin is a named account provisioned through a private server command. The migration creates only the role. Later invitations and role changes go through the authorized account workflow and its audit trail.

Account mutations use the Super Admin role row to serialize changes and then recheck the actor's current permissions. An account holder uses personal Security settings for their own password and cannot demote or deactivate themselves through user administration. Together these checks protect the last eligible administrator, including when two administrators submit conflicting changes at the same time.
