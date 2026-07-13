"use client";

import Link from "next/link";
import { FileText } from "lucide-react";

import type { WorkspaceTree } from "@/lib/workspace/queries";
import {
  createCourseAction,
  createNotebookAction,
  createSemesterAction,
  createTopicAction,
  deleteCourseAction,
  deleteNotebookAction,
  deleteSemesterAction,
  deleteTopicAction,
} from "@/lib/workspace/actions";
import { InlineCreateForm } from "@/components/workspace/inline-create-form";
import { DeleteIconButton } from "@/components/workspace/delete-icon-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function WorkspaceTreeView({ tree }: { tree: WorkspaceTree }) {
  return (
    <div className="flex flex-col gap-6">
      {tree.map((semester) => (
        <Card key={semester.id}>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">{semester.name}</CardTitle>
            <DeleteIconButton action={deleteSemesterAction} id={semester.id} label={semester.name} />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {semester.courses.map((course) => (
              <div key={course.id} className="border-border rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-medium">
                    {course.name}
                    {course.code && <Badge variant="secondary">{course.code}</Badge>}
                  </div>
                  <DeleteIconButton action={deleteCourseAction} id={course.id} label={course.name} />
                </div>

                <div className="mt-3 flex flex-col gap-3 pl-3">
                  {course.notebooks.map((notebook) => (
                    <div key={notebook.id} className="border-border/70 border-l pl-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{notebook.name}</span>
                        <DeleteIconButton
                          action={deleteNotebookAction}
                          id={notebook.id}
                          label={notebook.name}
                        />
                      </div>
                      <div className="mt-1 flex flex-col gap-1">
                        {notebook.topics.map((topic) => (
                          <div
                            key={topic.id}
                            className="hover:bg-accent flex items-center justify-between rounded-md px-2 py-1"
                          >
                            <Link
                              href={`/app/workspace/topics/${topic.id}`}
                              className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm"
                            >
                              <FileText className="size-3.5" />
                              {topic.name}
                            </Link>
                            <DeleteIconButton
                              action={deleteTopicAction}
                              id={topic.id}
                              label={topic.name}
                            />
                          </div>
                        ))}
                        <div className="pt-1">
                          <InlineCreateForm
                            action={createTopicAction}
                            placeholder="New topic"
                            hiddenFields={{ notebookId: notebook.id }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  <InlineCreateForm
                    action={createNotebookAction}
                    placeholder="New notebook"
                    hiddenFields={{ courseId: course.id }}
                  />
                </div>
              </div>
            ))}
            <InlineCreateForm
              action={createCourseAction}
              placeholder="New course"
              hiddenFields={{ semesterId: semester.id }}
            />
          </CardContent>
        </Card>
      ))}

      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="text-base">Add a semester</CardTitle>
        </CardHeader>
        <CardContent>
          <InlineCreateForm action={createSemesterAction} placeholder="e.g. Fall 2026" />
        </CardContent>
      </Card>
    </div>
  );
}
