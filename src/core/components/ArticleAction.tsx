import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import { trpc } from "src/utils/trpc";
import React, { useState } from "react"
import {
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
} from "@mui/material"
import PopupReview from "src/core/components/PopupReview"
import { MoreHoriz } from "@mui/icons-material"

export const ArticleAction = (props) => {
  const { article, articleHasReview } = props
  const { data: session } = useSession()
  const router = useRouter()
  const { mutateAsync: deleteReviewMutation } = trpc.review.deleteReview.useMutation()
  const { mutateAsync: changeReviewAnonimityMutation } = trpc.user.changeReviewAnonimity.useMutation()
  const [anchorEl, setAnchorEl] = useState(null)

  const handleClose = () => {
    setAnchorEl(null)
  }

  const actionOpen = Boolean(anchorEl)
  const handleClick = (event) => {
    setAnchorEl(event.currentTarget)
  }

  const handleDeleteReview = async (currentArticleId) => {
    await deleteReviewMutation(currentArticleId)
    router.reload()
  }
  const [isDeleteReviewDialogOpen, setIsDeleteReviewDialogOpen] = useState(false)
  const closeDeleteReviewDialog = () => {
    setIsDeleteReviewDialogOpen(false)
  }
  const openDeleteReviewDialog = () => {
    setIsDeleteReviewDialogOpen(true)
  }

  const handleOpenReviewDialog = () => {
    handleClose()
    setIsReviewDialogOpen(true)
  }
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false)
  const closeReviewDialog = () => {
    setIsReviewDialogOpen(false)
  }
  const [userHasReview, setUserHasReview] = useState(true)
  const [isChangeMade, setIsChangeMade] = useState(false)

  const handleChangeAnonymous = async (article) => {
    const newAnonymity = !article.review[0].isAnonymous
    await changeReviewAnonimityMutation({
      userId: session!.user!.id,
      articleId: article.id,
      isAnonymous: newAnonymity,
    })
    router.reload()
  }
  const isAnonymous = article.review[0].isAnonymous

  return (
    <>
      <IconButton onClick={handleClick}>
        <MoreHoriz className="text-gray-dark dark:text-gray-medium" />
      </IconButton>
      <Menu
        id="action-menu"
        anchorEl={anchorEl}
        open={actionOpen}
        onClose={handleClose}
        MenuListProps={{
          "aria-labelledby": "basic-button",
        }}
        PaperProps={{
          sx: {
            backgroundColor: "#545454",
            color: "white",
          },
        }}
      >
        <MenuItem onClick={handleOpenReviewDialog}>Edit</MenuItem>
        <MenuItem onClick={() => handleChangeAnonymous(article)}>
          {isAnonymous ? "Make Identifiable" : "Make Anonymous"}
        </MenuItem>
        <MenuItem onClick={openDeleteReviewDialog}>Delete</MenuItem>
      </Menu>
      <Dialog open={isReviewDialogOpen} onClose={closeReviewDialog}>
        <PopupReview
          article={article}
          handleClose={closeReviewDialog}
          userHasReview={userHasReview}
          setUserHasReview={setUserHasReview}
          setIsChangeMade={setIsChangeMade}
          session={session}
          articleHasReview={articleHasReview}
        />
      </Dialog>
      <Box>
        <Dialog open={isDeleteReviewDialogOpen} onClose={closeDeleteReviewDialog}>
          <DialogTitle id="deactivate-account">{"Deleting Your Review"}</DialogTitle>
          <DialogContent>
            Doing this will delete all of your submitted reviews for this article:{" "}
            <div className="font-bold">{article.title}</div>
          </DialogContent>
          <DialogActions>
            <button
              className="bg-gray-medium hover:bg-gray-dark text-white mx-2 rounded-md px-3 py-2 whitespace-nowrap"
              onClick={closeDeleteReviewDialog}
              autoFocus
            >
              Cancel
            </button>
            <button
              className="bg-red hover:bg-gray-dark text-white mx-2 rounded-md px-3 py-2 whitespace-nowrap"
              onClick={() => handleDeleteReview(article.id)}
            >
              Delete this review
            </button>
          </DialogActions>
        </Dialog>
      </Box>
    </>
  )
}
